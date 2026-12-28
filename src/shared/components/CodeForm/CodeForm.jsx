import { useRef, useState } from "react";
import { Button } from "@mui/material";
import "./CodeForm.css";

const CODE_LENGTH = 6;

const formatCode = (text) =>
  text
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase()
    .slice(0, CODE_LENGTH);

// One real input lies invisibly over six boxes, so typing, pasting and screen readers work as in any field.
const CodeForm = ({ code, error, onChange, onSubmit }) => {
  const [isShort, setIsShort] = useState(false);
  const input = useRef(null);

  const change = (text) => {
    setIsShort(false);
    onChange(formatCode(text));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (code.length === CODE_LENGTH) return onSubmit(code);
    setIsShort(true);
    input.current.focus();
  };

  const handlePaste = async () => {
    try {
      change(await navigator.clipboard.readText());
    } catch (err) {
      console.warn("Couldn't read the clipboard", err);
    }
    input.current.focus();
  };

  const message = isShort ? `A code has ${CODE_LENGTH} letters and numbers.` : error;

  return (
    <form className="code-form" onSubmit={handleSubmit} noValidate>
      <label>
        <input
          ref={input}
          value={code}
          onChange={(e) => change(e.target.value)}
          aria-label="Connection code"
          aria-invalid={Boolean(message)}
          aria-describedby="code-message"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
        />
        <span className="code-form-boxes" aria-hidden="true">
          {Array.from({ length: CODE_LENGTH }, (_, i) => (
            <span key={i} className={i === Math.min(code.length, CODE_LENGTH - 1) ? "next" : undefined}>
              {code[i]}
            </span>
          ))}
        </span>
      </label>
      <p id="code-message" role="alert">
        {message}
      </p>
      <div className="ticket-actions">
        <Button type="submit" variant="contained">
          Connect
        </Button>
        {navigator.clipboard?.readText && <Button onClick={handlePaste}>Paste code</Button>}
      </div>
    </form>
  );
};

export default CodeForm;
