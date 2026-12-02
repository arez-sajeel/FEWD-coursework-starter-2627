import { useEffect, useId, useRef, useState } from "react";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { useTasks } from "../hooks/useTasks";
import { useToast } from "../hooks/useToast";
import { describeHoursSoFar, hoursPromptStart, validateActualHours } from "../utils/completionHours";
import { formatHours } from "../utils/hours";
import { parseHours } from "../utils/taskValidation";
import styles from "./CompletionHoursPrompt.module.css";

// The quick "how long did it take?" question after a task is completed from any view. The
// provider decides when to ask (see changeStatus); this only shows the question.
//
// It is a small panel, not a modal: nothing behind it is blocked and it never comes back for
// the same task. Focus moves into it (the hours, already selected, so typing replaces them) so
// keyboard and screen reader users meet it straight away; Enter saves, and Escape or Skip
// closes it and puts focus back where it was. Completing another task replaces it.
export function CompletionHoursPrompt() {
  const { tasks, hoursPromptId, closeHoursPrompt, recordHours } = useTasks();
  const task = hoursPromptId ? tasks.find((t) => t._id === hoursPromptId) : null;
  // Deleted, or changed back to unfinished, while the question was open.
  if (!task || task.status !== "completed") return null;
  return <HoursPrompt key={task._id} task={task} onClose={closeHoursPrompt} onRecord={recordHours} />;
}

function HoursPrompt({ task, onClose, onRecord }) {
  const toast = useToast();
  const titleId = useId();
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();
  const panelRef = useRef(null);
  const inputRef = useRef(null);
  const openerRef = useRef(null);
  const [text, setText] = useState(() => hoursPromptStart(task));
  const [error, setError] = useState(null);

  useEffect(() => {
    openerRef.current = document.activeElement;
    inputRef.current.focus();
    inputRef.current.select();
  }, []);

  // Focus goes back only if it is still in the panel: a user who has moved on to something
  // else keeps their place. If the opener has gone (a card that moved out of view), the main
  // content gets it, so focus is never left on the page body.
  const close = () => {
    if (panelRef.current?.contains(document.activeElement)) {
      const opener = openerRef.current;
      if (opener?.isConnected && opener !== document.body) opener.focus();
      else document.getElementById("main")?.focus();
    }
    onClose();
  };

  const save = (event) => {
    event.preventDefault();
    const problem = validateActualHours(text);
    if (problem) {
      setError(problem);
      inputRef.current.focus();
      return;
    }
    const hours = parseHours(text);
    close();
    if (hours === (task.actualHours ?? 0)) return;
    onRecord(task._id, hours)
      .then((saved) => toast.success(`Recorded ${formatHours(hours)} on "${saved.title}".`))
      .catch(() => {});
  };

  const handleKeyDown = (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    close();
  };

  return (
    <section ref={panelRef} className={styles.prompt} aria-labelledby={titleId} onKeyDown={handleKeyDown}>
      <form onSubmit={save} noValidate className={styles.form}>
        <h2 id={titleId} className={styles.title}>
          <Icon name="check" size={18} className={styles.icon} />
          <span>
            &ldquo;{task.title}&rdquo; is done. How long did it take?
          </span>
        </h2>
        <p id={hintId} className={styles.hint}>
          {describeHoursSoFar(task)} Your answer improves the dashboard&rsquo;s estimate accuracy.
        </p>
        <div className={styles.row}>
          <label htmlFor={inputId} className={styles.label}>
            Actual hours
          </label>
          <input
            ref={inputRef}
            id={inputId}
            className={styles.input}
            inputMode="decimal"
            autoComplete="off"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setError(null);
            }}
            aria-invalid={error ? true : undefined}
            aria-describedby={`${titleId} ${hintId}${error ? ` ${errorId}` : ""}`}
          />
          <Button type="submit">Save</Button>
          <Button variant="ghost" onClick={close}>
            Skip
          </Button>
        </div>
        {error && (
          <p id={errorId} className={styles.error}>
            <Icon name="alert" size={16} />
            {error}
          </p>
        )}
      </form>
    </section>
  );
}
