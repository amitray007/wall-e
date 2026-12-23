import { useState, useEffect, useCallback, useRef } from 'react';
import { Button } from './Button';
import { Input } from './Input';
import { Loader2, Copy, Check, RefreshCw, ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../lib/utils';
import { useEngine } from '../contexts/EngineContext';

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

// Parse GitHub repository URL or short format
function parseGitHubRepo(input: string): { owner: string; repo: string } | null {
  if (!input.trim()) return null;

  const trimmed = input.trim();

  // Match various formats:
  // https://github.com/owner/repo
  // http://github.com/owner/repo
  // github.com/owner/repo
  // owner/repo
  const patterns = [
    /^https?:\/\/github\.com\/([^\/]+)\/([^\/\s]+)/i,
    /^github\.com\/([^\/]+)\/([^\/\s]+)/i,
    /^([^\/\s]+)\/([^\/\s]+)$/
  ];

  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match) {
      return {
        owner: match[1],
        repo: match[2].replace(/\.git$/, '') // Remove .git suffix if present
      };
    }
  }

  return null;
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

  const debounceTimerRef = useRef<number | null>(null);

  const canSave = repoOwner && repoName && branch && !shaError;

  const handleRepoUrlChange = (value: string) => {
    setRepoUrl(value);
    setUrlError('');

    const parsed = parseGitHubRepo(value);
    if (parsed) {
      setRepoOwner(parsed.owner);
      setRepoName(parsed.repo);
      setUrlError('');
    } else {
      if (value.trim()) {
        setUrlError('Use owner/repo or a github.com link.');
      }
    }
  };

  const handleFetchSHA = useCallback(async (silent = false) => {
    if (!repoOwner || !repoName || !branch) {
      if (!silent) {
        setShaError('Please fill in repository owner, name, and branch');
      }
      return null;
    }

    setFetchingSHA(true);
    setShaError('');
    if (!silent) {
      setTreeSha('');
    }

    try {
      const sha = await fetchSHA(repoOwner, repoName, branch);
      setTreeSha(sha);
      setShaError('');
      return sha;
    } catch (error) {
      // If "main" branch failed, try "master" as fallback
      if (branch === 'main') {
        try {
          const sha = await fetchSHA(repoOwner, repoName, 'master');
          setTreeSha(sha);
          setBranch('master'); // Auto-switch to master
          setShaError('');
          return sha;
        } catch {
          // Both branches failed, show original error
        }
      }

      const errorMsg =
        error instanceof Error
          ? error.message
          : 'Something went wrong. Please check repository details.';
      setShaError(errorMsg);
      return null;
    } finally {
      setFetchingSHA(false);
    }
  }, [repoOwner, repoName, branch, fetchSHA]);

  // Debounced auto-fetch when repo details change
  useEffect(() => {
    // Clear existing timer
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    // Only auto-fetch if we have all required fields
    if (repoOwner && repoName && branch) {
      debounceTimerRef.current = setTimeout(() => {
        handleFetchSHA(true); // Silent fetch
      }, 1000); // 1 second debounce
    }

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [repoOwner, repoName, branch, handleFetchSHA]);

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
      // If treeSha is empty, fetch it before saving
      let finalTreeSha = treeSha;
      if (!finalTreeSha) {
        const fetchedSha = await handleFetchSHA(false);
        if (!fetchedSha) {
          // Error already set by handleFetchSHA
          setSaving(false);
          return;
        }
        finalTreeSha = fetchedSha;
      }

      const excludedArray = excludedFolders
        .split(',')
        .map(f => f.trim())
        .filter(Boolean);

      const extensionsArray = imageExtensions
        .split(',')
        .map(ext => ext.trim())
        .filter(Boolean)
        .map(ext => ext.startsWith('.') ? ext : `.${ext}`);

      await addEngine({
        name: `${repoOwner}/${repoName}`,
        repoOwner,
        repoName,
        branch,
        treeSha: finalTreeSha,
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
                    setRepoOwner(e.target.value);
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
                    setRepoName(e.target.value);
                    setRepoUrl('');
                  }}
                  placeholder="wallpapers"
                  {...PLAIN_TEXT}
                />
              </Field>
            </div>

            <Field label="Branch" htmlFor="repo-branch">
              <Input id="repo-branch" type="text" value={branch} onChange={(e) => setBranch(e.target.value)} placeholder="main" required {...PLAIN_TEXT} />
            </Field>

            <Field label="Tree SHA" htmlFor="repo-sha" hint="Filled in automatically.">
              <div className="flex gap-2">
                <Input id="repo-sha" type="text" value={treeSha} readOnly placeholder="Waiting for a repo" className="font-mono text-xs" />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => handleFetchSHA(false)}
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
