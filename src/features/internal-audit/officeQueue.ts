type Handle = {
  getFile(): Promise<File>;
  createWritable(): Promise<{
    write(data: Blob | string): Promise<void>;
    close(): Promise<void>;
  }>;
};
type Folder = {
  getFileHandle(name: string, options?: { create: boolean }): Promise<Handle>;
  removeEntry(name: string): Promise<void>;
};
let selected: Folder | undefined;
export async function selectOfficeFolder() {
  const picker = (
    window as Window & {
      showDirectoryPicker?: (options: {
        mode: string;
        id: string;
      }) => Promise<Folder>;
    }
  ).showDirectoryPicker;
  if (!picker)
    throw Error("Use Chrome or Edge to connect the local Office folder.");
  selected = await picker.call(window, {
    mode: "readwrite",
    id: "ams-office-rendering",
  });
}
export const hasOfficeFolder = () => !!selected;
export async function renderOffice(
  ext: string,
  data: Uint8Array,
  required: string,
) {
  const dir = selected;
  if (!dir) throw Error("Connect the local Office folder first.");
  const stem = "ams-" + crypto.randomUUID(),
    names: string[] = [];
  async function write(suffix: string, body: Blob | string) {
    const name = stem + suffix,
      handle = await dir!.getFileHandle(name, { create: true }),
      w = await handle.createWritable();
    names.push(name);
    await w.write(body);
    await w.close();
  }
  async function read(suffix: string) {
    try {
      return await (await dir!.getFileHandle(stem + suffix)).getFile();
    } catch (e) {
      if ((e as DOMException).name === "NotFoundError") return;
      throw e;
    }
  }
  try {
    const digest = new Uint8Array(
      await crypto.subtle.digest("SHA-256", new Uint8Array(data)),
    );
    const hash = Array.from(digest, (x) =>
      x.toString(16).padStart(2, "0"),
    ).join("");
    await write("." + ext, new Blob([new Uint8Array(data)]));
    await write(
      ".request.json",
      JSON.stringify({
        ext,
        sha256: hash,
        fonts: required.split(", ").filter(Boolean),
      }),
    );
    const deadline = Date.now() + 120000;
    while (Date.now() < deadline) {
      const error = await read(".error.txt");
      if (error) throw Error(await error.text());
      if (await read(".done")) {
        const pdf = await read(".pdf");
        if (pdf)
          return new File([await pdf.arrayBuffer()], "office.pdf", {
            type: "application/pdf",
          });
      }
      await new Promise((resolve) => setTimeout(resolve, 650));
    }
    throw Error(
      "Office did not return a PDF within two minutes. Check the desktop companion.",
    );
  } finally {
    for (const name of [
      ...names.reverse(),
      stem + ".done",
      stem + ".error.txt",
      stem + ".pdf",
    ])
      await dir.removeEntry(name).catch(() => undefined);
  }
}
