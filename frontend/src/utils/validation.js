export function validateEmail(email) {
  if (!email) return "ኢሜይል ያስፈልጋል";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "ልክ የሆነ ኢሜይል ያስገቡ";
  return null;
}

export function validatePassword(password) {
  if (!password) return "የይለፍ ቃል ያስፈልጋል";
  if (password.length < 6) return "የይለፍ ቃል ቢያንስ 6 ቁምፊዎች መሆን አለበት";
  return null;
}

export function validatePhone(phone) {
  if (!phone) return "ስልክ ቁጥር ያስፈልጋል";
  if (!/^\+?[\d\s-]{7,15}$/.test(phone)) return "ልክ የሆነ ስልክ ቁጥር ያስገቡ";
  return null;
}

export function validateRequired(value, fieldName) {
  if (!value || !value.trim()) return `${fieldName} ያስፈልጋል`;
  return null;
}

export function validateNumber(value, fieldName) {
  if (value && isNaN(parseFloat(value))) return `ልክ የሆነ ቁጥር ያስገቡ ለ${fieldName}`;
  return null;
}

export function validateForm(fields) {
  const errors = {};
  for (const [key, validators] of Object.entries(fields)) {
    for (const validator of validators) {
      const error = validator();
      if (error) {
        errors[key] = error;
        break;
      }
    }
  }
  return Object.keys(errors).length > 0 ? errors : null;
}