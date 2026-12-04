import { useEffect } from "react";
import { Link, useLocation } from "react-router";
import { Alert } from "../components/Alert";
import { Button } from "../components/Button";
import { SlowRequestNotice } from "../components/SlowRequestNotice";
import { TextField } from "../components/TextField";
import { useAuth } from "../hooks/useAuth";
import { useForm } from "../hooks/useForm";
import { useToast } from "../hooks/useToast";
import {
  PASSWORD_MIN,
  USERNAME_MAX,
  USERNAME_MIN,
  validateRegister,
} from "../utils/authValidation";
import styles from "./AuthForm.module.css";

// 409 Conflict has no field details, but it is about the username.
const mapRegisterError = (err) => (err.status === 409 ? { username: err.message } : null);

export function RegisterPage() {
  const { register, clearNotice } = useAuth();
  const toast = useToast();
  const location = useLocation();

  const { values, errors, formError, submitting, handleChange, handleSubmit, fieldRef } = useForm({
    initialValues: { username: "", password: "", confirmPassword: "" },
    validate: validateRegister,
    mapError: mapRegisterError,
    onSubmit: async ({ username, password }) => {
      clearNotice();
      await register(username, password);
      toast.success(`Account created. Welcome, ${username.trim()}.`);
    },
  });

  useEffect(() => {
    document.title = "Create account · Study Planner";
  }, []);

  return (
    <>
      <div className={styles.heading}>
        <h1 tabIndex={-1} className={styles.title}>
          Create your account
        </h1>
        <p className={styles.intro}>Plan coursework, track deadlines and see what to do next.</p>
      </div>

      {formError && (
        <div className={styles.notices}>
          <Alert focusOnShow>{formError}</Alert>
        </div>
      )}

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <TextField
          label="Username"
          name="username"
          hint={`${USERNAME_MIN} to ${USERNAME_MAX} characters`}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          value={values.username}
          onChange={handleChange}
          error={errors.username}
          ref={fieldRef("username")}
        />
        <TextField
          label="Password"
          name="password"
          type="password"
          hint={`At least ${PASSWORD_MIN} characters`}
          autoComplete="new-password"
          value={values.password}
          onChange={handleChange}
          error={errors.password}
          ref={fieldRef("password")}
        />
        <TextField
          label="Confirm password"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          value={values.confirmPassword}
          onChange={handleChange}
          error={errors.confirmPassword}
          ref={fieldRef("confirmPassword")}
        />
        <Button type="submit" block loading={submitting} className={styles.submit}>
          {submitting ? "Creating account…" : "Create account"}
        </Button>
      </form>

      <SlowRequestNotice active={submitting} />

      <p className={styles.footer}>
        Already have an account?{" "}
        <Link to="/login" state={location.state}>
          Log in
        </Link>
      </p>
    </>
  );
}
