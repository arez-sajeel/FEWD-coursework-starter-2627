// Client-side checks for the login and register forms. They mirror the server's rules in
// server/validation/userValidation.js so most mistakes are caught before a request is sent;
// the server still validates everything.

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 30;
export const PASSWORD_MIN = 8;
// bcrypt only uses the first 72 bytes, so the server rejects longer passwords.
export const PASSWORD_MAX_BYTES = 72;

const byteLength = (text) => new TextEncoder().encode(text).length;

const isPasswordTooLong = (password) => byteLength(password) > PASSWORD_MAX_BYTES;

// Login only checks that both fields are filled in, as the server does, so accounts made
// under older rules can still sign in.
export const validateLogin = ({ username = "", password = "" }) => {
  const errors = {};
  if (username.trim() === "") errors.username = "Enter your username";
  if (password === "") errors.password = "Enter your password";
  else if (isPasswordTooLong(password)) errors.password = "Password is too long";
  return errors;
};

export const validateRegister = ({ username = "", password = "", confirmPassword = "" }) => {
  const errors = {};
  const name = username.trim();

  if (name === "") {
    errors.username = "Choose a username";
  } else if (name.length < USERNAME_MIN || name.length > USERNAME_MAX) {
    errors.username = `Username must be ${USERNAME_MIN} to ${USERNAME_MAX} characters`;
  }

  if (password === "") {
    errors.password = "Choose a password";
  } else if (password.length < PASSWORD_MIN) {
    errors.password = `Password must be at least ${PASSWORD_MIN} characters`;
  } else if (isPasswordTooLong(password)) {
    errors.password = "Password is too long";
  }

  if (confirmPassword === "") {
    errors.confirmPassword = "Enter your password again";
  } else if (password !== confirmPassword) {
    errors.confirmPassword = "Passwords do not match";
  }

  return errors;
};

export const hasErrors = (errors) => Object.keys(errors).length > 0;
