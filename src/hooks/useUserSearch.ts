import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getErrorMessage } from '../services/api';
import { searchUsers } from '../services/userService';
import type { UserSummary } from '../types/user';

interface UseUserSearchOptions {
  debounceMs?: number;
  minLength?: number;
  excludeUserIds?: string[];
  autoSearch?: boolean;
}

export function useUserSearch(options: UseUserSearchOptions = {}) {
  const {
    debounceMs = 300,
    minLength = 0,
    excludeUserIds = [],
    autoSearch = false,
  } = options;

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<UserSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  const excludeSet = useMemo(() => new Set(excludeUserIds), [excludeUserIds]);

  const search = useCallback(async (term: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError('');
    try {
      const users = await searchUsers(term, { size: 20, signal: controller.signal });
      if (!controller.signal.aborted) {
        setResults(users);
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      setError(getErrorMessage(err, 'Erro ao buscar usuários.'));
      setResults([]);
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!autoSearch && trimmed.length === 0) {
      abortRef.current?.abort();
      setResults([]);
      setLoading(false);
      setError('');
      return;
    }

    if (trimmed.length > 0 && trimmed.length < minLength) {
      setResults([]);
      return;
    }

    const timer = window.setTimeout(() => {
      void search(trimmed);
    }, debounceMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [query, autoSearch, minLength, debounceMs, search]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const users = useMemo(
    () => results.filter((user) => !excludeSet.has(user.id)),
    [results, excludeSet],
  );

  const clear = useCallback(() => {
    abortRef.current?.abort();
    setQuery('');
    setResults([]);
    setError('');
    setLoading(false);
  }, []);

  return {
    query,
    setQuery,
    users,
    rawUsers: results,
    loading,
    error,
    search,
    clear,
  };
}
