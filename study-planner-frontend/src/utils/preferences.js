// Parsers for values kept in localStorage (see useUserPreference): each returns the clean
// value, or null when the stored text is missing or not valid.

export const parseBoolean = (value) => {
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  return null;
};
