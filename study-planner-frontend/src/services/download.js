// Saves text as a file through the browser's normal download (a temporary <a download> link to
// a Blob). Nothing is sent anywhere. Returns false if the browser could not start it.
export const downloadFile = (filename, text, type) => {
  try {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
    // Revoked after the click has been handled, so the download has started.
    setTimeout(() => URL.revokeObjectURL(url), 0);
    return true;
  } catch {
    return false;
  }
};
