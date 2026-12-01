import { useEffect, useMemo, useState } from 'react';
import { Link, useMatch, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Camera, CheckCircle2, CloudOff, KeyRound, Loader2, ScanLine, ShieldCheck } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useInstaller } from '@/hooks/useInstaller';
import OnboardingCard from '@/components/OnboardingCard';
import DemoSignupComplete from '@/components/DemoSignupComplete';
import QrScanner from '@/components/QrScanner';
import PhotoLocationNote from '@/components/PhotoLocationNote';
import { readPhotoLocation } from '@/lib/photoLocation';
import {
  isNetworkError,
  isOnline,
  listInstallDrafts,
  queueInstallDraftFromForm,
  saveInstallDraft,
  syncInstallDrafts,
} from '@/lib/offlineDraftQueue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/ui/use-toast';

const initialForm = {
  install_date: new Date().toISOString().slice(0, 10),
  site_postcode: '',
  wholesaler: '',
  wholesaler_branch: '',
  consent_confirmed: false,
};

const UK_POSTCODE_PATTERN = /^(GIR 0AA|[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2})$/;

function formatPostcode(value) {
  const compact = value.toUpperCase().replace(/\s+/g, '');
  return compact.length > 3 ? `${compact.slice(0, -3)} ${compact.slice(-3)}` : compact;
}

async function compressInstallPhoto(file) {
  if (!file || file.size <= 350 * 1024) return file;

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('The selected photo could not be prepared for upload.'));
      element.src = objectUrl;
    });

    const maxEdge = 1600;
    const scale = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight));
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { alpha: false });
    context.drawImage(image, 0, 0, width, height);

    const makeBlob = (type, quality) => new Promise((resolve) => canvas.toBlob(resolve, type, quality));
    let blob = await makeBlob('image/webp', 0.78);
    let extension = 'webp';
    if (!blob) {
      blob = await makeBlob('image/jpeg', 0.8);
      extension = 'jpg';
    }
    if (!blob || blob.size >= file.size) return file;

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'fastamps-install';
    return new File([blob], `${baseName}.${extension}`, {
      type: blob.type,
      lastModified: Date.now(),
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function photoLocationFields(prefix, location) {
  if (!location) return {};
  return {
    [`${prefix}_latitude`]: location.latitude,
    [`${prefix}_longitude`]: location.longitude,
    [`${prefix}_location_accuracy`]: location.accuracy_m ?? undefined,
    [`${prefix}_location_source`]: location.source,
    [`${prefix}_location_captured_at`]: location.captured_at,
  };
}

export default function SubmitInstall() {
  const navigate = useNavigate();
  // Mobile tab panes render beside the outlet, outside the child route context.
  const claimToken = useMatch('/claim/:claimToken')?.params.claimToken;
  const queryClient = useQueryClient();
  const { data, isLoading } = useInstaller();
  const installer = data?.installer;
  const isDemoAccount = installer?.is_demo === true;
  const [charger, setCharger] = useState(null);
  const [pin, setPin] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [resolving, setResolving] = useState(Boolean(claimToken));
  const [resolveError, setResolveError] = useState('');
  const [form, setForm] = useState(initialForm);
  const [photo, setPhoto] = useState(null);
  const [serialPhoto, setSerialPhoto] = useState(null);
  const [photoLocations, setPhotoLocations] = useState({ installed: null, serial: null });
  const [queuedDrafts, setQueuedDrafts] = useState([]);
  const [syncingDrafts, setSyncingDrafts] = useState(false);
  const [locatingPhoto, setLocatingPhoto] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitStage, setSubmitStage] = useState('');
  const [error, setError] = useState('');
  const [showScanner, setShowScanner] = useState(false);
  const [manualEntry, setManualEntry] = useState(false);
  const [postcodeError, setPostcodeError] = useState('');

  const preview = useMemo(() => photo ? URL.createObjectURL(photo) : null, [photo]);
  const serialPreview = useMemo(() => serialPhoto ? URL.createObjectURL(serialPhoto) : null, [serialPhoto]);

  // Pre-fill the wholesaler fields from the installer's nominated wholesaler
  // so a previously saved preference carries into each new install claim.
  useEffect(() => {
    if (!installer) return;
    setForm((current) => ({
      ...current,
      wholesaler: current.wholesaler || installer.nominated_wholesaler || '',
      wholesaler_branch: current.wholesaler_branch || installer.nominated_branch || '',
    }));
  }, [installer]);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
      if (serialPreview) URL.revokeObjectURL(serialPreview);
    };
  }, [preview, serialPreview]);

  useEffect(() => {
    if (!installer || !claimToken) return;
    let active = true;
    const resolveQr = async () => {
      setResolving(true);
      setResolveError('');
      try {
        const response = await base44.functions.invoke('resolve-charger-claim', {
          claim_token: claimToken,
        });
        if (active) {
          setCharger(response.data.charger);
          // The QR resolves the charger, so its serial and PIN arrive filled in.
          setSerialNumber(response.data.charger.serial_number || '');
          setPin(response.data.charger.pin_code || '');
        }
      } catch (err) {
        if (active) {
          setResolveError(err.response?.data?.error || err.message || 'This charger QR code could not be verified.');
        }
      } finally {
        if (active) setResolving(false);
      }
    };
    resolveQr();
    return () => {
      active = false;
    };
  }, [claimToken, installer]);

  const refreshDrafts = async () => {
    try {
      setQueuedDrafts(await listInstallDrafts());
    } catch {
      setQueuedDrafts([]);
    }
  };

  const runDraftSync = async () => {
    if (!isOnline() || syncingDrafts) return;
    setSyncingDrafts(true);
    try {
      const result = await syncInstallDrafts({
        invokeSubmit: async (payload) => {
          await base44.functions.invoke('submit-install-claim-v2', payload);
        },
      });
      if (result.synced > 0) {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['install-claims'] }),
          queryClient.invalidateQueries({ queryKey: ['programme-report'] }),
        ]);
        toast({
          title: result.synced === 1 ? 'Queued install submitted' : `${result.synced} queued installs submitted`,
          description: 'Drafts are always submitted through the live FastAmps claim API — never approved offline.',
        });
      }
      await refreshDrafts();
    } finally {
      setSyncingDrafts(false);
    }
  };

  useEffect(() => {
    refreshDrafts();
    const onOnline = () => {
      refreshDrafts();
      runDraftSync();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
    // Intentionally mount-only: sync retries when connectivity returns.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (installer) runDraftSync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [installer?.id]);

  const resolvePin = async (event) => {
    event.preventDefault();
    setResolveError('');
    setResolving(true);
    try {
      const response = await base44.functions.invoke('resolve-charger-claim', {
        serial_number: serialNumber.trim().toUpperCase(),
        pin_code: pin.trim(),
      });
      setCharger(response.data.charger);
    } catch (err) {
      setResolveError(err.response?.data?.error || err.message || 'That charger PIN could not be verified.');
    } finally {
      setResolving(false);
    }
  };

  const resetToPin = () => {
    setCharger(null);
    setPhoto(null);
    setSerialPhoto(null);
    setPhotoLocations({ installed: null, serial: null });
    setError('');
    setResolveError('');
    if (claimToken) navigate('/register-install', { replace: true });
  };

  const handleQrDetected = async (payload = {}) => {
    const { token, serial, pin, registration, website, kind } = payload;
    setShowScanner(false);
    setCharger(null);
    setResolveError('');
    if (website || kind === 'website') {
      setManualEntry(true);
      setResolveError('That QR opens the FastAmps Connect website only. Scan a charger label QR, or enter its serial number and PIN.');
      return;
    }
    if (token) {
      navigate(`/claim/${encodeURIComponent(token)}`, { replace: true });
      return;
    }
    if (registration || kind === 'registration') {
      setManualEntry(true);
      setResolveError('This is a general registration QR. Enter the charger serial number and PIN, or scan its individual label.');
      return;
    }
    if (serial) {
      // Older labels list the serial and PIN instead of a claim link.
      setSerialNumber(serial);
      setPin(/^\d{6}$/.test(pin) ? pin : '');
      setManualEntry(true);
      setResolveError('That label lists a serial number. Enter its six-digit PIN, then verify.');
      return;
    }
    setResolveError('That QR code did not contain a charger reference. Scan the label printed on the charger, or enter its serial number and PIN.');
  };

  const choosePhoto = async (file, type = 'installed') => {
    setError('');
    const setter = type === 'serial' ? setSerialPhoto : setPhoto;
    const clearLocation = () => setPhotoLocations((current) => ({ ...current, [type]: null }));
    if (!file) {
      setter(null);
      clearLocation();
      return;
    }
    if (!String(file.type || '').startsWith('image/')) {
      setter(null);
      clearLocation();
      setError('Choose an image from your camera or photo library.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setter(null);
      clearLocation();
      setError('That photo is larger than 15 MB. Choose a smaller image and try again.');
      return;
    }
    setter(file);
    clearLocation();
    setLocatingPhoto(type);
    try {
      const location = await readPhotoLocation(file);
      setPhotoLocations((current) => ({ ...current, [type]: location }));
    } finally {
      setLocatingPhoto('');
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (!charger?.claim_token || !charger.serial_number || !charger.pin_code) {
      setError('Verify the charger serial number and PIN before continuing.');
      return;
    }
    if (!serialPhoto || !photo) {
      setError('Add both photos: a readable serial number fixed to the charger, and the complete fitted charger.');
      return;
    }
    if (!(form.wholesaler || '').trim() || !(form.wholesaler_branch || '').trim()) {
      setError('Enter the wholesaler company and the exact branch or town where this charger was purchased.');
      return;
    }

    const formattedPostcode = formatPostcode(form.site_postcode);
    if (!UK_POSTCODE_PATTERN.test(formattedPostcode)) {
      setPostcodeError('Enter a valid UK postcode, for example NG1 1AA.');
      return;
    }
    setPostcodeError('');
    setForm((current) => ({ ...current, site_postcode: formattedPostcode }));

    setSubmitting(true);
    setSubmitStage('Uploading two photos…');
    let serialUrl = '';
    let installUrl = '';
    try {
      if (!isOnline()) {
        await queueInstallDraftFromForm({
          charger,
          form: { ...form, site_postcode: formattedPostcode },
          photoLocations,
          reason: 'offline',
        });
        await refreshDrafts();
        toast({
          title: 'Saved as offline draft',
          description: 'When you are back online, reopen Register install to upload photos and submit through the normal claim API.',
        });
        return;
      }
      const [preparedSerialPhoto, preparedInstallPhoto] = await Promise.all([
        compressInstallPhoto(serialPhoto), compressInstallPhoto(photo),
      ]);
      const [serialUpload, installUpload] = await Promise.all([
        base44.integrations.Core.UploadFile({ file: preparedSerialPhoto }),
        base44.integrations.Core.UploadFile({ file: preparedInstallPhoto }),
      ]);
      serialUrl = serialUpload.file_url;
      installUrl = installUpload.file_url;
      setSubmitStage('Verifying installation and submitting claim…');
      await base44.functions.invoke('submit-install-claim-v2', {
        claim_token: charger.claim_token,
        serial_number: charger.serial_number,
        pin_code: charger.pin_code,
        serial_photo_url: serialUrl,
        install_photo_url: installUrl,
        ...photoLocationFields('serial_photo', photoLocations.serial),
        ...photoLocationFields('install_photo', photoLocations.installed),
        install_date: form.install_date,
        site_postcode: formattedPostcode,
        wholesaler: form.wholesaler,
        wholesaler_branch: form.wholesaler_branch,
        consent_confirmed: form.consent_confirmed,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['install-claims'] }),
        queryClient.invalidateQueries({ queryKey: ['programme-report'] }),
      ]);
      toast({
        title: 'Install submitted',
        description: 'Pending FastAmps approval for the extra warranty year (3 → 4) and your £10 reward.',
      });
      navigate('/installs');
    } catch (err) {
      if (isNetworkError(err)) {
        await saveInstallDraft({
          kind: 'install_claim',
          status: serialUrl && installUrl ? 'queued' : 'needs_photos',
          reason: 'network_error',
          error_message: err.message || 'Network error while submitting',
          claim_token: charger.claim_token,
          serial_number: charger.serial_number,
          pin_code: charger.pin_code,
          install_date: form.install_date,
          site_postcode: formattedPostcode,
          wholesaler: form.wholesaler,
          wholesaler_branch: form.wholesaler_branch,
          consent_confirmed: form.consent_confirmed,
          photo_locations: photoLocations,
          serial_photo_url: serialUrl || undefined,
          install_photo_url: installUrl || undefined,
          created_at: new Date().toISOString(),
        });
        await refreshDrafts();
        toast({
          title: 'Saved for retry',
          description: serialUrl && installUrl
            ? 'Your draft will submit automatically when the connection recovers.'
            : 'Reconnect, then reopen this screen to finish photo upload and submit.',
        });
        setError('');
      } else {
        setError(err.response?.data?.error || err.message || 'We could not submit this install. Please try again.');
      }
    } finally {
      setSubmitting(false);
      setSubmitStage('');
    }
  };

  if (isLoading) return <div className="text-sm text-muted-foreground">Loading...</div>;
  if (!installer) return <OnboardingCard user={data?.user} />;

  if (resolving && !charger) {
    return (
      <div className="max-w-xl rounded-3xl border border-border bg-muted/60 p-8 text-center">
        <Loader2 className="mx-auto h-7 w-7 animate-spin text-accent" />
        <h1 className="mt-4 text-xl font-semibold">Checking your charger</h1>
        <p className="mt-2 text-sm text-muted-foreground">This will only take a moment.</p>
      </div>
    );
  }

  if (!charger && isDemoAccount && !claimToken && !manualEntry && !showScanner) {
    return (
      <div className="max-w-xl">
        <DemoSignupComplete onScan={() => setShowScanner(true)} onManual={() => setManualEntry(true)} />
      </div>
    );
  }

  if (!charger) {
    return (
      <div className="max-w-xl space-y-6">
        <div>
          <div className="text-[11px] uppercase tracking-[0.22em] text-accent">FastAmps Connect</div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Register an install</h1>
          <p className="mt-2 text-muted-foreground">
            Type the serial number and six-digit PIN from the stickers on the charger. Then photograph those stickers and the fitted EV charger to register the extra year of warranty (3 → 4 years) and your reward.
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-muted/40 p-4 text-sm text-foreground/80">
          <div className="font-semibold">No branch QR label? That is fine.</div>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Many wholesaler packs only have serial and PIN stickers. Enter both values below — you do not need a QR code to register this install.
          </p>
        </div>

        {claimToken && resolveError && (
          <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-5 text-sm text-amber-800 dark:text-amber-100/75">
            {resolveError}
          </div>
        )}

        {isDemoAccount && (
          <div className="rounded-2xl border border-accent/30 bg-accent/10 p-5 text-sm text-foreground/80">
            <span className="font-semibold">Demo installer account.</span> Installations submitted from this account are reviewed but never paid.
          </div>
        )}

        {showScanner ? (
          <QrScanner onDetected={handleQrDetected} onClose={() => setShowScanner(false)} />
        ) : (
          <form onSubmit={resolvePin} className="rounded-3xl border border-border bg-muted/60 p-6 md:p-8">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/15 text-accent">
              <KeyRound className="h-6 w-6" />
            </div>
            <div className="mt-5 text-sm font-semibold">1. Enter the sticker details</div>
            <Label htmlFor="charger-serial" className="mt-4 block">Charger serial number</Label>
            <Input
              id="charger-serial"
              required
              autoFocus
              autoComplete="off"
              autoCapitalize="characters"
              placeholder="From the serial sticker on the charger"
              value={serialNumber}
              onChange={(event) => setSerialNumber(event.target.value.toUpperCase())}
              className="mt-2 h-12 bg-background border-border"
            />
            <Label htmlFor="charger-pin" className="mt-4 block">Six-digit charger PIN</Label>
            <Input
              id="charger-pin"
              required
              autoComplete="off"
              inputMode="numeric"
              maxLength={6}
              pattern="[0-9]{6}"
              placeholder="e.g. 012345"
              value={pin}
              onChange={(event) => setPin(event.target.value)}
              className="mt-2 h-14 bg-background border-border text-lg tracking-wider"
              aria-describedby="charger-pin-hint"
            />
            <p id="charger-pin-hint" className="mt-1.5 text-xs text-muted-foreground">Copy the PIN sticker exactly, including any leading zeros.</p>
            {!claimToken && resolveError && (
              <div className="mt-3 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                {resolveError}
              </div>
            )}
            <Button type="submit" disabled={resolving || !serialNumber.trim() || !/^[0-9]{6}$/.test(pin)} className="mt-5 h-12 w-full bg-primary text-white">
              {resolving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Checking charger...</> : 'Verify serial number and PIN'}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setShowScanner(true)} className="mt-3 h-11 w-full text-muted-foreground">
              <ScanLine className="mr-2 h-4 w-4" />Optional: scan a charger QR if the label has one
            </Button>
            <p className="mt-3 text-center text-xs leading-5 text-muted-foreground/80">
              After verification, your phone camera opens so you can photograph the stickers and the fitted charger.
            </p>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-7">
      {queuedDrafts.length > 0 && (
        <div className="rounded-2xl border border-amber-400/35 bg-amber-400/10 p-4 text-sm text-amber-950 dark:text-amber-100">
          <div className="flex items-start gap-3">
            <CloudOff className="mt-0.5 h-5 w-5 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="font-semibold">
                {queuedDrafts.length === 1 ? '1 offline install draft waiting' : `${queuedDrafts.length} offline install drafts waiting`}
              </div>
              <p className="mt-1 text-xs leading-5 opacity-90">
                Drafts sync through the normal FastAmps claim API when online. Nothing is approved or rewarded offline.
              </p>
              <Button
                type="button"
                variant="outline"
                disabled={syncingDrafts || !isOnline()}
                onClick={runDraftSync}
                className="mt-3 h-9 border-amber-500/40 bg-background/60 text-amber-950 dark:text-amber-50"
              >
                {syncingDrafts ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Syncing…</> : 'Sync drafts now'}
              </Button>
            </div>
          </div>
        </div>
      )}
      <div>
        <div className="text-[11px] uppercase tracking-[0.22em] text-accent">FastAmps Connect</div>
        <h1 className="mt-2 text-3xl md:text-4xl font-semibold tracking-tight">Photograph stickers and the fitted charger</h1>
        <p className="mt-2 text-muted-foreground">
          Charger {charger.serial_number} is verified. Take two photos so FastAmps can approve the install, extend warranty from 3 to 4 years, and release your reward.
        </p>
      </div>

      <div className="grid sm:grid-cols-3 gap-3">
        {[
          [CheckCircle2, '1. Serial + PIN checked', charger.product_model],
          [Camera, '2. Two photos', 'Stickers, then fitted charger'],
          [ShieldCheck, '3. Submit for approval', 'Warranty 3 → 4 years + £10'],
        ].map(([Icon, title, copy]) => (
          <div key={title} className="rounded-2xl border border-border bg-muted/60 p-4">
            <Icon className="w-5 h-5 text-accent" />
            <div className="mt-3 text-sm font-semibold">{title}</div>
            <div className="mt-1 text-xs leading-5 text-muted-foreground">{copy}</div>
          </div>
        ))}
      </div>

      <form onSubmit={submit} className="rounded-3xl border border-border bg-muted/60 p-5 md:p-8 space-y-6">
        <div className="rounded-2xl border border-emerald-400/25 bg-emerald-400/[0.07] p-4 sm:flex sm:items-center sm:justify-between">
          <div>
            <div className="text-xs uppercase tracking-[0.14em] text-emerald-700 dark:text-emerald-200/70">Verified charger</div>
            <div className="mt-1 font-semibold">{charger.product_model} · {charger.serial_number}</div>
            <div className="mt-2 text-sm text-foreground/75">PIN: <span className="font-semibold tracking-wider text-foreground">{charger.pin_code}</span></div>
            {charger.is_demo && (
              <div className="mt-2 text-xs text-accent">Demo charger — this claim is reviewed but never paid.</div>
            )}
          </div>
          <Button type="button" variant="ghost" onClick={resetToPin} className="mt-2 px-0 text-xs text-muted-foreground sm:mt-0 sm:px-3">
            Use another charger
          </Button>
        </div>

        <div>
          <Label htmlFor="serial-photo">1. Photo of serial and PIN stickers *</Label>
          <p className="mt-1 text-xs text-muted-foreground">
            Photograph the physical stickers on this charger so the serial number and PIN are both readable. One clear close-up is enough if both stickers are in frame.
          </p>
          <label htmlFor="serial-photo" className="relative mt-2 block cursor-pointer overflow-hidden rounded-2xl border border-dashed border-primary/50 bg-primary/5 hover:bg-primary/10 transition-colors">
            {serialPreview ? (
              <img src={serialPreview} alt="Serial and PIN sticker evidence preview" decoding="async" className="w-full max-h-64 object-contain" />
            ) : (
              <div className="min-h-36 flex flex-col items-center justify-center px-5 text-center">
                <Camera className="w-7 h-7 text-accent" />
                <div className="mt-2 text-sm font-semibold">Open camera — serial and PIN stickers</div>
                <div className="mt-1 text-xs text-muted-foreground">Take photo or choose from gallery</div>
              </div>
            )}
            <input id="serial-photo" type="file" accept="image/*" capture="environment" required aria-label="Photo showing the serial and PIN stickers on the charger" className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0" onChange={(event) => choosePhoto(event.target.files?.[0] || null, 'serial')} />
          </label>
          {serialPhoto && (
            <div className="mt-2 space-y-1 text-xs">
              <div className="text-accent">Sticker photo ready · {serialPhoto.name}</div>
              <PhotoLocationNote location={photoLocations.serial} locating={locatingPhoto === 'serial'} />
            </div>
          )}
        </div>

        <div>
          <Label htmlFor="photo">2. Photo of the fitted EV charger *</Label>
          <p className="mt-1 text-xs text-muted-foreground">
            Show the complete installed charger in place. This evidence completes warranty registration and the reward claim.
          </p>
          <label htmlFor="photo" className="relative mt-2 block cursor-pointer overflow-hidden rounded-2xl border border-dashed border-primary/50 bg-primary/5 hover:bg-primary/10 transition-colors">
            {preview ? (
              <img src={preview} alt="Fitted EV charger preview" decoding="async" className="w-full max-h-80 object-cover" />
            ) : (
              <div className="min-h-52 flex flex-col items-center justify-center px-6 text-center">
                <Camera className="w-8 h-8 text-accent" />
                <div className="mt-3 text-sm font-semibold">Open camera — fitted EV charger</div>
                <div className="mt-1 text-xs text-muted-foreground">Make sure the charger and its position on the wall are clear.</div>
              </div>
            )}
            <input
              id="photo"
              type="file"
              accept="image/*"
              capture="environment"
              required
              aria-label="Take or choose a fitted EV charger photo"
              className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
              onChange={(event) => choosePhoto(event.target.files?.[0] || null)}
            />
          </label>
          {photo && (
            <div className="mt-2 space-y-1 text-xs">
              <div className="text-accent">Installation photo ready · {photo.name}</div>
              <PhotoLocationNote location={photoLocations.installed} locating={locatingPhoto === 'installed'} />
            </div>
          )}
        </div>

        <p className="rounded-xl border border-border bg-black/[0.03] p-3 text-xs leading-5 text-muted-foreground dark:bg-black/10">
          FastAmps records where each photo was taken — from the photo&apos;s own location data, or from your device when the photo has none. Approved evidence registers the extra year of warranty cover (3 → 4 years) for this installation.
        </p>

        <div className="grid md:grid-cols-2 gap-5">
          <div className="space-y-2">
            <Label htmlFor="date">Install date *</Label>
            <Input id="date" type="date" required value={form.install_date}
              onChange={(event) => setForm({ ...form, install_date: event.target.value })} className="h-12 bg-background border-border" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="postcode">Site postcode *</Label>
            <Input id="postcode" required autoCapitalize="characters" autoComplete="postal-code" placeholder="e.g. NG1 1AA"
              value={form.site_postcode}
              onChange={(event) => {
                setForm({ ...form, site_postcode: event.target.value.toUpperCase() });
                if (postcodeError) setPostcodeError('');
              }}
              onBlur={() => {
                const formatted = formatPostcode(form.site_postcode);
                setForm({ ...form, site_postcode: formatted });
                setPostcodeError(formatted && !UK_POSTCODE_PATTERN.test(formatted) ? 'Enter a valid UK postcode, for example NG1 1AA.' : '');
              }}
              aria-invalid={Boolean(postcodeError)}
              aria-describedby={postcodeError ? 'postcode-error' : undefined}
              className={`h-12 bg-background border-border ${postcodeError ? 'border-destructive focus-visible:ring-destructive' : ''}`} />
            {postcodeError && <p id="postcode-error" className="text-xs text-destructive">{postcodeError}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="wholesaler">Wholesaler company *</Label>
            <Input id="wholesaler" required placeholder="e.g. Links Electrical"
              value={form.wholesaler} onChange={(event) => setForm({ ...form, wholesaler: event.target.value })}
              className="h-12 bg-background border-border" />
            <p className="text-xs text-muted-foreground">Pre-filled from your usual wholesaler — change it if this charger was bought elsewhere.</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="branch">Wholesaler branch or town *</Label>
            <Input id="branch" required placeholder="e.g. Shrewsbury"
              value={form.wholesaler_branch} onChange={(event) => setForm({ ...form, wholesaler_branch: event.target.value })}
              className="h-12 bg-background border-border" />
          </div>
        </div>

        <label className="flex items-start gap-3 rounded-xl border border-border bg-black/[0.03] dark:bg-black/10 p-4 text-sm text-foreground/80">
          <input type="checkbox" required checked={form.consent_confirmed}
            onChange={(event) => setForm({ ...form, consent_confirmed: event.target.checked })}
            className="mt-0.5 h-4 w-4 accent-blue-500" />
          <span>I confirm this is a genuine FastAmps installation and the information supplied is accurate.</span>
        </label>

        {error && <div className="rounded-xl bg-destructive/10 border border-destructive/30 p-3 text-sm text-destructive">{error}</div>}

        <Button type="submit" disabled={submitting} className="w-full h-13 bg-primary text-white hover:bg-primary/85 font-semibold text-base">
          {submitting ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{submitStage || 'Submitting…'}</> : 'Submit for 4-year warranty + £10 reward'}
        </Button>
        <p className="text-center text-xs text-muted-foreground/80">
          FastAmps reviews the photos. Once approved, warranty extends from 3 to 4 years and the £10 reward becomes available.
        </p>
      </form>

      <Link to="/installs" className="inline-flex text-sm text-muted-foreground hover:text-accent">View existing installation claims</Link>
    </div>
  );
}