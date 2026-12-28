import { useEffect, useRef, useState } from "react";
import { Button } from "@mui/material";
import CodeForm from "../CodeForm/CodeForm";
import { formatSize, shortenName } from "../../format";
import "./Ticket.css";

const CODE_LIFETIME_MS = 10 * 60 * 1000; // the server's roomTtlMs

const Countdown = () => {
  const [ends] = useState(() => Date.now() + CODE_LIFETIME_MS);
  const [left, setLeft] = useState(CODE_LIFETIME_MS);
  useEffect(() => {
    const interval = setInterval(() => setLeft(Math.max(0, ends - Date.now())), 1000);
    return () => clearInterval(interval);
  }, [ends]);
  const seconds = Math.round(left / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

const CopyableCode = ({ code }) => {
  const [isCopied, setIsCopied] = useState(false);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setIsCopied(true);
    } catch (err) {
      console.warn("Couldn't copy the code", err);
    }
  };
  return (
    <>
      <button type="button" className="ticket-code" onClick={handleCopy} aria-label={`Copy the code ${code}`}>
        <span>{code.slice(0, 3)}</span>
        <span>{code.slice(3)}</span>
      </button>
      <p>{isCopied ? "Copied" : "Tap the code to copy it"}</p>
    </>
  );
};

const PickerText = () => (
  <>
    <svg className="ticket-arrow" viewBox="0 0 48 48" aria-hidden="true">
      <path d="M5 31v9a4 4 0 0 0 4 4h30a4 4 0 0 0 4-4v-9" />
      <path className="tip" d="M24 33V5M12 16 24 4l12 12" />
    </svg>
    <h2>
      <span className="for-mouse">Drop your file here</span>
      <span className="for-touch">Choose a file</span>
    </h2>
    <p>
      <span className="for-mouse">or click anywhere on this half to choose one</span>
      <span className="for-touch">Tap anywhere on this half</span>
    </p>
  </>
);

const FileName = ({ name }) => <h2 title={name}>{shortenName(name)}</h2>;

const Percent = ({ label, value }) => (
  <div
    className="ticket-percent"
    role="progressbar"
    aria-label={label}
    aria-valuemin={0}
    aria-valuemax={100}
    aria-valuenow={value}
  >
    {value}%
  </div>
);

const Barcode = ({ fill }) => (
  <div className="ticket-barcode" aria-hidden="true">
    <span style={{ transform: `scaleX(${fill})` }} />
  </div>
);

const filled = ({ status, progress }) => (status === "completed" ? 1 : progress / 100);
const sizeSoFar = ({ size, progress }) => `${formatSize(Math.round((size * progress) / 100))} of ${formatSize(size)}`;

const announce = ({ phase, roomCode, checkCode, outgoing, incoming }) => {
  if (incoming?.status === "request") return `${incoming.name} is waiting for you to accept it`;
  if (incoming) return { receiving: "Receiving", completed: "File received", failed: "Not received" }[incoming.status];
  if (outgoing) {
    return {
      waiting: "Waiting for them to accept the file",
      sending: "Sending",
      completed: "File delivered",
      rejected: "Not sent",
      failed: "Not sent",
    }[outgoing.status];
  }
  if (phase === "waiting") return `Your code is ${roomCode.split("").join(" ")}`;
  if (phase === "verifying") return `Matching number ${checkCode}`;
  return { starting: "Connecting to the server", connecting: "Connecting", connected: "Connected" }[phase] ?? "";
};

// One claim ticket. The left half is this device's and the right half is the other device's.
// The barcode across both is the progress bar. When files go both ways at once, each half shows its own.
const Ticket = ({
  connection, // from useWebRTC
  file, // chosen but not delivered yet
  code, // typed by the receiver
  isDragging,
  sendError,
  joinError,
  onPick,
  onRemoveFile,
  onSend,
  onSendAnother,
  onCodeChange,
  onJoin,
  onConfirm,
  onMismatch,
  onDownload,
}) => {
  const { phase, isHost, roomCode, checkCode, outgoing, incoming } = connection;
  const { disconnect, acceptFile, closeOutgoing, closeIncoming } = connection;
  const isConnected = phase === "connected";
  const isPairing = phase !== "idle" && !isConnected;
  const isTwoWay = Boolean(outgoing && incoming);
  const transfer = outgoing ?? incoming;
  const isMatching = !transfer && phase === "verifying";
  const isTorn = !transfer && isHost && (phase === "waiting" || phase === "connecting");
  const isPicking = !transfer && !isPairing && !file;
  const step = [phase, outgoing?.status, incoming?.status].join();

  // A step often removes the button that was just pressed. Keep keyboard users on the ticket.
  const ticket = useRef(null);
  const lastStep = useRef(step);
  useEffect(() => {
    if (lastStep.current === step) return;
    lastStep.current = step;
    if (document.activeElement === document.body) ticket.current.focus({ preventScroll: true });
  }, [step]);

  const incomingActions = incoming && (
    <div className="ticket-actions">
      {incoming.status === "request" && (
        <>
          <Button variant="contained" onClick={acceptFile}>
            Accept
          </Button>
          <Button onClick={closeIncoming}>Decline</Button>
        </>
      )}
      {incoming.status === "receiving" && <Button onClick={closeIncoming}>Cancel</Button>}
      {incoming.status === "completed" && (
        <Button variant="contained" onClick={onDownload}>
          Download file
        </Button>
      )}
      {(incoming.status === "completed" || incoming.status === "failed") && (
        <Button onClick={closeIncoming}>Close</Button>
      )}
    </div>
  );
  const incomingDetails = incoming?.message ?? (incoming?.status === "receiving" ? sizeSoFar(incoming) : formatSize(incoming?.size ?? 0));

  const renderOutgoing = () => {
    const { name, size, status, message, progress } = outgoing;
    const isActive = status === "waiting" || status === "sending";
    const hasFailed = status === "rejected" || status === "failed";
    return (
      <>
        <FileName name={name} />
        {status === "waiting" && <p>Waiting for them to accept it.</p>}
        {status === "sending" && isTwoWay && <Percent label="Sending progress" value={progress} />}
        {status === "sending" && <p>{sizeSoFar(outgoing)}</p>}
        {status === "completed" && <p>{isTwoWay ? `Delivered, ${formatSize(size)}` : formatSize(size)}</p>}
        {hasFailed && <p>{message}</p>}
        <div className="ticket-actions">
          {isActive && <Button onClick={closeOutgoing}>Cancel</Button>}
          {status === "completed" && (
            <Button variant="contained" onClick={onSendAnother}>
              Send another file
            </Button>
          )}
          {/* A new code can't show while a received file still fills the ticket */}
          {hasFailed && (isConnected || !incoming) && (
            <Button variant="contained" onClick={onSend}>
              Try again
            </Button>
          )}
          {hasFailed && <Button onClick={closeOutgoing}>Close</Button>}
        </div>
      </>
    );
  };

  const renderYourHalf = () => {
    if (outgoing) return renderOutgoing();
    if (incoming) {
      return (
        <>
          <p>Coming your way</p>
          <FileName name={incoming.name} />
          <p>{incomingDetails}</p>
          {incoming.status !== "request" && incomingActions}
        </>
      );
    }
    if (isMatching) return <h2 className="ticket-question">Is this number on {isHost ? "their" : "the sender’s"} screen too?</h2>;
    if (isPairing && isHost) {
      return (
        <>
          <p>Your half</p>
          <FileName name={file.name} />
          <p>{formatSize(file.size)}, ready to go as soon as they connect.</p>
          <Button onClick={disconnect}>Cancel</Button>
        </>
      );
    }
    if (isPairing) {
      return (
        <>
          <h2>Looking for the sender</h2>
          <p>
            Using code <b>{code}</b>
          </p>
          <Button onClick={disconnect}>Cancel</Button>
        </>
      );
    }
    if (file) {
      return (
        <>
          <p>Ready to send</p>
          <FileName name={file.name} />
          <p>{formatSize(file.size)}</p>
          {sendError && <p className="ticket-error" role="alert">{sendError}</p>}
          <div className="ticket-actions">
            <Button variant="contained" onClick={onSend}>
              Send file
            </Button>
            <Button onClick={onRemoveFile}>Remove</Button>
          </div>
        </>
      );
    }
    return (
      <>
        <PickerText />
        {sendError && <p className="ticket-error" role="alert">{sendError}</p>}
      </>
    );
  };

  const renderTheirHalf = () => {
    if (isTwoWay) {
      return (
        <>
          <p>Coming your way</p>
          <FileName name={incoming.name} />
          {incoming.status === "receiving" && <Percent label="Receiving progress" value={incoming.progress} />}
          <p>{incomingDetails}</p>
          {incomingActions}
        </>
      );
    }
    if (incoming?.status === "request") {
      return (
        <>
          <h2>Want it?</h2>
          {incomingActions}
        </>
      );
    }
    if (transfer?.status === "completed") return <p className="ticket-stamp">Delivered</p>;
    if (transfer?.status === "failed" || transfer?.status === "rejected") {
      return <p className="ticket-stamp bad">{outgoing ? "Not sent" : "Not received"}</p>;
    }
    if (transfer) return <Percent label={outgoing ? "Sending progress" : "Receiving progress"} value={transfer.progress} />;
    if (isMatching && isHost) {
      return (
        <div className="ticket-actions">
          <Button variant="contained" onClick={onConfirm}>
            It matches, send the file
          </Button>
          <Button onClick={onMismatch}>It doesn’t match</Button>
        </div>
      );
    }
    if (isMatching) {
      return (
        <>
          <p>Read it to the sender. They press the button.</p>
          <Button onClick={disconnect}>Cancel</Button>
        </>
      );
    }
    if (phase === "waiting") {
      return (
        <>
          <p>Give this half to them</p>
          <CopyableCode code={roomCode} />
          <p>
            Works once. Gone in <b><Countdown /></b>
          </p>
        </>
      );
    }
    if (phase === "starting") {
      return (
        <>
          <h2>{isHost ? "Getting your code" : "Connecting"}</h2>
          <p>This can take up to a minute if the server was asleep.</p>
        </>
      );
    }
    if (phase === "connecting") {
      return (
        <>
          <h2>Connecting</h2>
          <p>{isHost ? "Someone entered your code." : "Found the sender."}</p>
        </>
      );
    }
    if (isConnected) {
      return (
        <>
          <h2>Connected</h2>
          <p>Either of you can send a file now.</p>
          <Button onClick={disconnect}>Disconnect</Button>
        </>
      );
    }
    return (
      <>
        <h2>Got a code?</h2>
        <p>Type the code the sender gave you.</p>
        <CodeForm code={code} error={joinError} onChange={onCodeChange} onSubmit={onJoin} />
      </>
    );
  };

  const across = transfer ? filled(transfer) * 2 : 2;
  const className = ["ticket", isTorn && "torn", isMatching && "matching", isDragging && "dragging"].filter(Boolean).join(" ");

  return (
    <section ref={ticket} tabIndex={-1} className={className} aria-label="Send or receive a file">
      <div className="ticket-half yours">
        {/* Always on the page: an offer can arrive while the browser's file window is open, and the choice must still count */}
        <label className="ticket-drop" hidden={!isPicking}>
          <input
            type="file"
            id="file-input"
            aria-label="Choose a file to send"
            onChange={(e) => {
              if (e.target.files[0]) onPick(e.target.files[0]);
              e.target.value = "";
            }}
          />
        </label>
        <div className="ticket-content" key={`yours ${step}`}>
          {renderYourHalf()}
        </div>
        <Barcode fill={isTwoWay ? filled(outgoing) : Math.min(across, 1)} />
      </div>
      {isMatching && (
        <p className="ticket-number">
          <b>{checkCode.slice(0, 3)}</b> <b>{checkCode.slice(4)}</b>
        </p>
      )}
      <div className="ticket-half theirs">
        <div className="ticket-content" key={`theirs ${step}`}>
          {renderTheirHalf()}
        </div>
        <Barcode fill={isTwoWay ? filled(incoming) : Math.max(across - 1, 0)} />
      </div>
      <p className="visually-hidden" role="status">
        {announce(connection)}
      </p>
    </section>
  );
};

export default Ticket;
