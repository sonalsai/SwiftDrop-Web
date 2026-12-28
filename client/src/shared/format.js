const UNITS = ["B", "KB", "MB", "GB", "TB", "PB"];

export const formatSize = (bytes) => {
  const unit = bytes < 1 ? 0 : Math.floor(Math.log2(bytes) / 10);
  return `${(bytes / 1024 ** unit).toFixed(unit > 1 ? 1 : 0)} ${UNITS[unit]}`;
};

// Cuts the middle, because the end shows what kind of file it is.
export const shortenName = (name) => {
  const letters = [...name];
  return letters.length > 60 ? `${letters.slice(0, 40).join("")}…${letters.slice(-16).join("")}` : name;
};
