import { useEffect } from "react";
import { Link, useLocation } from "react-router";
import { Alert } from "../components/Alert";
import { Button } from "../components/Button";
import { SlowRequestNotice } from "../components/SlowRequestNotice";
import { TextField } from "../components/TextField";
import { useAuth } from "../hooks/useAuth";
import { useForm } from "../hooks/useForm";
import { useToast } from "../hooks/useToast";
import { validateLogin } from "../utils/authValidation";
import styles from "./AuthForm.module.css";

// The demo account's details are shown in development, and in a build made with
// VITE_SHOW_DEMO_ACCOUNT=true (the public demo deployment). Both values are fixed at build time.
const showDemoAccount = () => import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO_ACCOUNT === "true";

export function LoginPage() {
  const { login, notice, clearNotice } = useAuth();
  const toast = useToast();
  const location = useLocation();

  const { values, errors, formError, submitting, handleChange, handleSubmit, fieldRef } = useForm({
    initialValues: { username: "", password: "" },
    validate: validateLogin,
    onSubmit: async ({ username, password }) => {
      clearNotice();
      await login(username, password);
      // Leaving this page is handled by RedirectIfAuthed once the session exists.
      toast.success(`Welcome back, ${username.trim()}.`);
    },
  });

  useEffect(() => {
    document.title = "Log in · Study Planner";
  }, []);

  return (
    <>
      <div className={styles.heading}>
        <h1 tabIndex={-1} className={styles.title}>
          Welcome back
        </h1>
        <p className={styles.intro}>Log in to see your deadlines and plan your study time.</p>
      </div>

      {(notice || formError) && (
        <div className={styles.notices}>
          {notice && <Alert tone="info">{notice}</Alert>}
          {formError && <Alert focusOnShow>{formError}</Alert>}
        </div>
      )}

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <TextField
          label="Username"
          name="username"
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
          autoComplete="current-password"
          value={values.password}
          onChange={handleChange}
          error={errors.password}
          ref={fieldRef("password")}
        />
        <Button type="submit" block loading={submitting} className={styles.submit}>
          {submitting ? "Logging in…" : "Log in"}
        </Button>
      </form>

      <SlowRequestNotice active={submitting} />

      {showDemoAccount() && (
        <p className={styles.demo}>
          Demo account: <code>testuser</code> / <code>password123</code>
        </p>
      )}

      <p className={styles.footer}>
        New here?{" "}
        <Link to="/register" state={location.state}>
          Create an account
        </Link>
      </p>
    </>
  );
}
