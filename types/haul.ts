import { z } from "zod";

export type HaulType = {
  id: number;
  no: number;
  name: string;
  address: string;
  isMainRow: boolean;
  index: number;
  arwahId: number;
  arwahName: string;
  arwahAddress: string;
  groupColor: string;
};

const FORBIDDEN_GREETING_REGEX =
  /(?:^|\s)(?:bapak\.?|bp\.?|ibu\.?|sdr\.?|adik\.?)(?=\s|$)/i;

const LEADING_GREETING_REGEX =
  /^(?:(?:bapak|bp|ibu|sdr|adik)\.?\s+)+/i;

export const FORBIDDEN_GREETING_MESSAGE =
  "Jangan tulis kata sapaan (Bp., Bapak., Ibu, Sdr., Adik) di kolom nama — pilih lewat kolom Sapaan.";

export function hasForbiddenGreeting(value: string): boolean {
  return FORBIDDEN_GREETING_REGEX.test(value.trim());
}

export function stripGreetingFromList(names: string[]): string[] {
  const seen = new Set<string>();
  const cleaned: string[] = [];

  for (const raw of names) {
    const stripped = raw.trim().replace(LEADING_GREETING_REGEX, "").trim();
    if (!stripped) continue;
    const key = stripped.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      cleaned.push(stripped);
    }
  }

  return cleaned.sort((a, b) => a.localeCompare(b, "id-ID"));
}

export const arwahSchema = z.object({
  greeting: z.string().min(1, "Sapaan arwah wajib diisi"),
  name: z
    .string()
    .min(1, "Nama arwah wajib diisi")
    .refine((val) => !hasForbiddenGreeting(val), {
      message: FORBIDDEN_GREETING_MESSAGE,
    }),
  address: z.string().min(1, "Alamat makam wajib diisi"),
});

export const haulFormSchema = z.object({
  senderName: z
    .string()
    .min(1, "Nama pengirim wajib diisi")
    .refine((val) => !hasForbiddenGreeting(val), {
      message: FORBIDDEN_GREETING_MESSAGE,
    }),
  senderGreeting: z.string().min(1, "Sapaan wajib diisi"),
  senderAddress: z.string().min(1, "Alamat pengirim wajib diisi"),
});

export type HaulFormValues = z.infer<typeof haulFormSchema>;
export type ArwahFormValues = z.infer<typeof arwahSchema>;

export type DeleteArwahResult = {
  success: boolean;
  nextArwah?: {
    id: number;
    arwah_name: string;
  } | null;
};

export type DeleteSenderResult = {
  success: boolean;
};
