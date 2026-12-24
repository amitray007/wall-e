import { useState, useEffect, useCallback, useRef } from 'react';
import { Button } from './Button';
import { Input } from './Input';
import { Loader2, Copy, Check, RefreshCw, ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../lib/utils';
import { useEngine } from '../contexts/EngineContext';
import { parseGitHubRepoFromUrl } from '../lib/url-params';

interface AddEngineFormProps {
  onSuccess: () => void;
  onCancel: () => void;
}

/** Repo names and folders are not prose, so the phone keyboard must not correct them. */
const PLAIN_TEXT = { autoCapitalize: 'off', autoCorrect: 'off', spellCheck: false } as const;

function Field({ label, htmlFor, hint, children }: { label: string; htmlFor: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium">{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

interface FoundRepo {
  sha: string;
  /** The branch the SHA belongs to: `master` when the repo has no `main`. */
  branch: string;
}

export function AddEngineForm({ onSuccess, onCancel }: AddEngineFormProps) {
  const { addEngine, fetchSHA } = useEngine();

  const [repoUrl, setRepoUrl] = useState('');
  const [repoOwner, setRepoOwner] = useState('');
  const [repoName, setRepoName] = useState('');
  const [branch, setBranch] = useState('main');
  const [treeSha, setTreeSha] = useState('');
  const [excludedFolders, setExcludedFolders] = useState('.github');
  const [imageExtensions, setImageExtensions] = useState('.png,.jpg,.jpeg,.webp,.gif,.bmp');

  const [fetchingSHA, setFetchingSHA] = useState(false);
  const [shaError, setShaError] = useState('');
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [urlError, setUrlError] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [saveError, setSaveError] = useState('');

  const latestCheck = useRef(0);
  const branchWasGuessed = useRef(false);

  const canSave = repoOwner && repoName && branch && !shaError;

  /** Each edit makes the SHA found so far, and any answer still on its way, belong to another repo. */
  const forgetFoundRepo = () => {
    latestCheck.current += 1;
    setFetchingSHA(false);
    setTreeSha('');
    setShaError('');
  };

  const changeRepo = (owner: string, name: string) => {
    forgetFoundRepo();
    setRepoOwner(owner);
    setRepoName(name);
    if (branchWasGuessed.current) {
      branchWasGuessed.current = false;
      setBranch('main');
    }
  };

  const handleRepoUrlChange = (value: string) => {
    setRepoUrl(value);
    const parsed = parseGitHubRepoFromUrl(value);
    changeRepo(parsed?.owner ?? '', parsed?.repo ?? '');
    setUrlError(!parsed && value.trim() ? 'Use owner/repo or a github.com link.' : '');
  };

  /** The commit of the chosen branch, or of `master` when a repo has no `main`. */
  const findRepo = useCallback(async (): Promise<FoundRepo> => {
    try {
      return { sha: await fetchSHA(repoOwner, repoName, branch), branch };
    } catch (error) {
      if (branch !== 'main') throw error;
      try {
        return { sha: await fetchSHA(repoOwner, repoName, 'master'), branch: 'master' };
      } catch {
        throw error; // Both failed: the branch the visitor asked for explains it best.
      }
    }
  }, [repoOwner, repoName, branch, fetchSHA]);

  /** Checks the repo and shows what it found. Returns null on failure, or when the form changed meanwhile. */
  const checkRepo = useCallback(async (): Promise<FoundRepo | null> => {
    const check = ++latestCheck.current;
    const isCurrent = () => check === latestCheck.current;
    setFetchingSHA(true);
    setShaError('');
    try {
      const found = await findRepo();
      if (!isCurrent()) return null;
      branchWasGuessed.current ||= found.branch !== branch;
      setBranch(found.branch);
      setTreeSha(found.sha);
      return found;
    } catch (error) {
      if (isCurrent()) setShaError(error instanceof Error ? error.message : 'Something went wrong. Please check repository details.');
      return null;
    } finally {
      if (isCurrent()) setFetchingSHA(false);
    }
  }, [findRepo, branch]);

  // Debounced auto-fetch when repo details change
  useEffect(() => {
    if (!repoOwner || !repoName || !branch || treeSha || shaError || saving) return;
    const timer = window.setTimeout(checkRepo, 1000);
    return () => window.clearTimeout(timer);
  }, [repoOwner, repoName, branch, treeSha, shaError, saving, checkRepo]);

  const handleCopySHA = () => {
    if (treeSha) {
      navigator.clipboard.writeText(treeSha);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!canSave) return;

    setSaving(true);
    setSaveError('');

    try {
      const found = treeSha ? { sha: treeSha, branch } : await checkRepo();
      if (!found) return;

      const excludedArray = excludedFolders
        .split(',')
        .map(f => f.trim())
        .filter(Boolean);

      const extensionsArray = imageExtensions
        .split(',')
        .map(ext => ext.trim())
        .filter(Boolean)
        .map(ext => ext.startsWith('.') ? ext : `.${ext}`)
        .map(ext => ext.toLowerCase());

      await addEngine({
        name: `${repoOwner}/${repoName}`,
        repoOwner,
        repoName,
        branch: found.branch,
        treeSha: found.sha,
        excludedFolders: excludedArray,
        imageExtensions: extensionsArray
      });

      onSuccess();
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Failed to add collection';
      setSaveError(errorMsg);
    } finally {
      setSaving(false);
    }
  };

  const repoStatus = urlError
    ? { tone: 'error', text: urlError }
    : fetchingSHA
    ? { tone: 'muted', text: 'Checking the repo…' }
    : shaError
    ? { tone: 'error', text: shaError }
    : treeSha && repoOwner && repoName
    ? { tone: 'ok', text: `Found ${repoOwner}/${repoName} on ${branch}` }
    : null;

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <Field label="GitHub repo" htmlFor="repo-url">
        <Input
          id="repo-url"
          type="text"
          value={repoUrl}
          onChange={(e) => handleRepoUrlChange(e.target.value)}
          placeholder="owner/repo or github.com/owner/repo"
          autoFocus
          inputMode="url"
          enterKeyHint="done"
          {...PLAIN_TEXT}
          aria-invalid={Boolean(urlError || shaError)}
          className={urlError || shaError ? 'ring-2 ring-red-500/40' : ''}
        />
        {repoStatus && (
          <p className={cn('mt-1.5 flex items-center gap-1.5 text-xs', {
            'text-red-500': repoStatus.tone === 'error',
            'text-muted-foreground': repoStatus.tone === 'muted',
            'text-emerald-600 dark:text-emerald-400': repoStatus.tone === 'ok',
          })}>
            {repoStatus.tone === 'muted' && <Loader2 className="w-3 h-3 animate-spin" />}
            {repoStatus.tone === 'ok' && <Check className="w-3 h-3" />}
            {repoStatus.text}
          </p>
        )}
      </Field>

      <div className="rounded-2xl bg-muted/50">
        <button
          type="button"
          onClick={() => setShowAdvanced(!showAdvanced)}
          aria-expanded={showAdvanced}
          className="flex w-full items-center gap-2 rounded-2xl px-4 py-3 text-sm font-medium hover:bg-muted touch:active:bg-muted"
        >
          <ChevronRight className={cn('w-4 h-4 transition-transform', showAdvanced && 'rotate-90')} />
          Advanced
          <span className="ml-auto text-xs font-normal text-muted-foreground">Branch, folders, file types</span>
        </button>

        {showAdvanced && (
          <div className="space-y-4 px-4 pb-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Owner" htmlFor="repo-owner">
                <Input
                  id="repo-owner"
                  type="text"
                  value={repoOwner}
                  onChange={(e) => {
                    changeRepo(e.target.value, repoName);
                    setRepoUrl('');
                  }}
                  placeholder="octocat"
                  {...PLAIN_TEXT}
                />
              </Field>
              <Field label="Repository" htmlFor="repo-name">
                <Input
                  id="repo-name"
                  type="text"
                  value={repoName}
                  onChange={(e) => {
                    changeRepo(repoOwner, e.target.value);
                    setRepoUrl('');
                  }}
                  placeholder="wallpapers"
                  {...PLAIN_TEXT}
                />
              </Field>
            </div>

            <Field label="Branch" htmlFor="repo-branch">
              <Input id="repo-branch" type="text" value={branch} onChange={(e) => { forgetFoundRepo(); branchWasGuessed.current = false; setBranch(e.target.value); }} placeholder="main" required {...PLAIN_TEXT} />
            </Field>

            <Field label="Tree SHA" htmlFor="repo-sha" hint="Filled in automatically.">
              <div className="flex gap-2">
                <Input id="repo-sha" type="text" value={treeSha} readOnly placeholder="Waiting for a repo" className="font-mono text-xs" />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={checkRepo}
                  disabled={fetchingSHA || !repoOwner || !repoName || !branch}
                  aria-label="Fetch the tree SHA again"
                  className="h-10 w-10 shrink-0"
                >
                  {fetchingSHA ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                </Button>
                <Button type="button" variant="outline" size="icon" onClick={handleCopySHA} disabled={!treeSha} aria-label="Copy the tree SHA" className="h-10 w-10 shrink-0">
                  {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                </Button>
              </div>
            </Field>

            <Field label="Skip folders" htmlFor="repo-excluded" hint="Comma separated.">
              <Input id="repo-excluded" type="text" value={excludedFolders} onChange={(e) => setExcludedFolders(e.target.value)} placeholder=".github, docs" {...PLAIN_TEXT} />
            </Field>

            <Field label="File types" htmlFor="repo-extensions" hint="Comma separated.">
              <Input id="repo-extensions" type="text" value={imageExtensions} onChange={(e) => setImageExtensions(e.target.value)} placeholder=".png, .jpg, .webp" {...PLAIN_TEXT} />
            </Field>
          </div>
        )}
      </div>

      {saveError && <p role="alert" className="rounded-xl bg-red-500/10 px-3.5 py-2.5 text-sm text-red-500">{saveError}</p>}

      <div className="sheet-actions flex gap-2">
        <Button type="button" variant="outline" onClick={onCancel} className="flex-1">
          Cancel
        </Button>
        <Button type="submit" disabled={!canSave || saving} className="flex-1">
          {saving ? <><Loader2 className="w-4 h-4 animate-spin" />Adding…</> : 'Add collection'}
        </Button>
      </div>
    </form>
  );
}
