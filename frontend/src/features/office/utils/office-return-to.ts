const SAFE_RETURN_TO = /^\/office\/(full\/)?(nolon-car|contract-car|company-car)$/;

/** Locale-prefixed paths like `/ar/office/nolon-car` are normalized for matching. */
export function resolveSafeOfficeReturnTo(returnTo: string | null): string | null {
  if (!returnTo || !returnTo.startsWith('/')) {
    return null;
  }
  if (returnTo.includes('://') || returnTo.includes('..')) {
    return null;
  }

  const withoutLocale = returnTo.replace(/^\/(ar|en)(?=\/)/, '');
  if (!SAFE_RETURN_TO.test(withoutLocale)) {
    return null;
  }

  return returnTo;
}
