const ALLOWED_STATUSES = new Set(['', 'alive', 'dead', 'unknown']);
const NAME_PATTERN = /^[A-Za-z0-9\s.'-]+$/;
const HAS_ALPHANUMERIC_PATTERN = /[A-Za-z0-9]/;

/**
 * Validates character search inputs before issuing any fetch() request.
 *
 * Rules:
 *  - Rejects blank submissions when no status filter is selected.
 *  - When a name is provided:
 *    - Rejects names shorter than 2 characters.
 *    - Rejects names longer than 40 characters.
 *    - Rejects invalid symbols outside letters, numbers, spaces, periods, hyphens, and apostrophes.
 *  - Status must be one of '', 'alive', 'dead', or 'unknown'.
 */
export function validateCharacterQuery({ name, status }) {
  const errors = [];
  const invalidFields = [];

  const trimmedName = typeof name === 'string' ? name.trim() : '';
  const normalizedStatus = typeof status === 'string' ? status.trim().toLowerCase() : '';

  if (!ALLOWED_STATUSES.has(normalizedStatus)) {
    errors.push('Select a valid life status: Alive, Dead, Unknown, or Any.');
    invalidFields.push('status-select');
  }

  if (trimmedName.length === 0 && normalizedStatus === '') {
    errors.push(
      'Please enter a character name or select a status (Alive, Dead, Unknown) before searching.'
    );
    invalidFields.push('name-input', 'status-select');
  } else if (trimmedName.length > 0) {
    if (trimmedName.length < 2) {
      errors.push('Character name is too short. Enter at least 2 characters.');
      invalidFields.push('name-input');
    } else if (trimmedName.length > 40) {
      errors.push('Character name is too long. Enter 40 characters or fewer.');
      invalidFields.push('name-input');
    } else if (
      !NAME_PATTERN.test(trimmedName) ||
      !HAS_ALPHANUMERIC_PATTERN.test(trimmedName)
    ) {
      errors.push(
        'Character name contains invalid symbols. Use letters, numbers, spaces, periods, hyphens, or apostrophes only.'
      );
      invalidFields.push('name-input');
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors, invalidFields };
  }

  return {
    valid: true,
    errors: [],
    invalidFields: [],
    data: {
      name: trimmedName,
      status: normalizedStatus,
    },
  };
}
