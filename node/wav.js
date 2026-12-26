import { readFileSync } from "node:fs";

// Read mono PCM16 for the sample rate declared by the session.
export function readWav(path, sampleRate) {
  const buf = readFileSync(path);
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error(`${path} is not a WAV file`);
  }
  let offset = 12;
  let format = null;
  while (offset + 8 <= buf.length) {
    const id = buf.toString("ascii", offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    const body = offset + 8;
    if (id === "fmt ") {
      format = {
        channels: buf.readUInt16LE(body + 2),
        rate: buf.readUInt32LE(body + 4),
        bits: buf.readUInt16LE(body + 14),
      };
    } else if (id === "data") {
      if (!format || format.channels !== 1 || format.bits !== 16 || format.rate !== sampleRate) {
        throw new Error(
          `${path} must be mono, 16-bit, ${sampleRate} Hz. Convert with: ` +
            `afconvert -f WAVE -d LEI16@${sampleRate} -c 1 in.wav out.wav`,
        );
      }
      const end = body + size;
      if (end > buf.length) throw new Error(`${path}: truncated WAV data chunk`);
      if (size % 2 !== 0) throw new Error(`${path}: incomplete PCM16 sample`);
      return buf.subarray(body, end);
    }
    offset = body + size + (size % 2);
  }
  throw new Error(`${path} has no data chunk`);
}
