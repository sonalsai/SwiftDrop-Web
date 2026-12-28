// The certificate fingerprints in both SDPs are known to both devices, so both compute the same code.
// It lets people confirm who connected. It is too short to expose someone who controls the Firebase project.
export const checkCode = (localSdp, remoteSdp) => {
  const sum = [localSdp, remoteSdp]
    .map((sdp) => /^a=fingerprint:\S+ (\S+)/m.exec(sdp)[1].replaceAll(":", "").slice(0, 12))
    .reduce((total, hex) => total + parseInt(hex, 16), 0);
  const digits = String(sum % 1_000_000).padStart(6, "0");
  return `${digits.slice(0, 3)} ${digits.slice(3)}`;
};
