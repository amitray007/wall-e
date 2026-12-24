import { useState } from 'react';
import { AlertTriangle, ExternalLink, Eye, EyeOff, Check, Trash2, Loader2 } from 'lucide-react';
import { Button } from './Button';
import { Input } from './Input';
import { isPhone } from '../lib/phone';
import { 
  getGitHubToken, 
  saveGitHubToken, 
  removeGitHubToken, 
  isValidTokenFormat,
  hasGitHubToken,
  isTokenRejected,
  validateTokenWithAPI,
  fetchRateLimitInfo,
  clearRateLimitInfo
} from '../lib/github-token';

interface GitHubTokenSettingsProps {
  onTokenChanged?: () => void;
}

export function GitHubTokenSettings({ onTokenChanged }: GitHubTokenSettingsProps) {
  const [token, setToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [isEditing, setIsEditing] = useState(!hasGitHubToken());
  const [validating, setValidating] = useState(false);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const hasExistingToken = hasGitHubToken();
  const rejected = isTokenRejected();

  const handleSave = async () => {
    setError('');
    setSuccess(false);

    if (!token.trim()) {
      setError('Please enter a token');
      return;
    }

    if (!isValidTokenFormat(token)) {
      setError('Invalid token format. Should start with "ghp_" or "github_pat_"');
      return;
    }

    // Validate token with GitHub API
    setValidating(true);
    try {
      const validation = await validateTokenWithAPI(token);
      
      if (!validation.valid) {
        setError(validation.error || 'Token validation failed');
        return;
      }

      // Token is valid, save it
      saveGitHubToken(token);
      
      // Fetch updated rate limit info
      await fetchRateLimitInfo();
      
      setToken('');
      setShowToken(false);
      setIsEditing(false);
      setSuccess(true);
      onTokenChanged?.();
      
      setTimeout(() => setSuccess(false), 3000);
    } catch {
      setError('Could not check the token. Try again.');
    } finally {
      setValidating(false);
    }
  };

  const handleRemove = () => {
    removeGitHubToken();
    // Drop the cached authenticated limits so the next read shows the real 60/hour.
    clearRateLimitInfo();
    setConfirmingRemove(false);
    setIsEditing(true);
    onTokenChanged?.();
  };

  const handleEdit = () => {
    const existingToken = getGitHubToken();
    if (existingToken) {
      setToken(existingToken);
    }
    setIsEditing(true);
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        GitHub allows 60 requests an hour without a token. A free token raises it to 5,000.
      </p>

      {!isEditing && hasExistingToken ? (
        <div className="flex items-center gap-2 rounded-2xl bg-muted p-2 pl-4">
          {rejected
            ? <AlertTriangle className="w-4 h-4 shrink-0 text-amber-500" aria-hidden="true" />
            : <Check className="w-4 h-4 text-emerald-500" aria-hidden="true" />}
          <span className="flex-1 text-sm font-medium">{rejected ? 'Token expired or revoked' : 'Token saved'}</span>
          <Button variant="ghost" size="sm" onClick={handleEdit}>Replace</Button>
          {confirmingRemove ? (
            <Button size="sm" onClick={handleRemove} className="bg-red-500 text-white hover:bg-red-600">Remove</Button>
          ) : (
            <Button variant="ghost" size="icon" onClick={() => setConfirmingRemove(true)} aria-label="Remove token" className="h-9 w-9 hover:text-red-500">
              <Trash2 className="w-4 h-4" />
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="relative">
            <Input
              type={showToken ? 'text' : 'password'}
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="ghp_… or github_pat_…"
              aria-label="GitHub token"
              aria-invalid={Boolean(error)}
              className={error ? 'pr-11 ring-2 ring-red-500/40' : 'pr-11'}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSave();
              }}
              // A phone would open the keyboard over the link that explains where to get a token.
              autoFocus={!isPhone()}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="done"
            />
            <button
              type="button"
              onClick={() => setShowToken(!showToken)}
              aria-label={showToken ? 'Hide token' : 'Show token'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground phone:right-0 phone:grid phone:h-11 phone:w-11 phone:place-items-center"
            >
              {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {error && <p role="alert" className="text-xs text-red-500">{error}</p>}
          {success && (
            <p className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
              <Check className="w-3 h-3" />
              Token saved
            </p>
          )}

          <div className="flex gap-2">
            {hasExistingToken && (
              <Button
                variant="outline"
                onClick={() => {
                  setIsEditing(false);
                  setToken('');
                  setError('');
                }}
                disabled={validating}
                className="flex-1"
              >
                Cancel
              </Button>
            )}
            <Button onClick={handleSave} className="flex-1" disabled={validating || !token.trim()}>
              {validating ? <><Loader2 className="w-4 h-4 animate-spin" />Checking…</> : 'Save token'}
            </Button>
          </div>

          <p className="text-xs text-muted-foreground">
            <a
              href="https://github.com/settings/tokens/new?scopes=&description=WALL-E%20Gallery"
              target="_blank"
              rel="noopener noreferrer"
              className="tap-target inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-4"
            >
              Create a token on GitHub
              <ExternalLink className="w-3 h-3" />
            </a>{' '}
            with no scopes. It stays in this browser.
          </p>
        </div>
      )}
    </div>
  );
}

