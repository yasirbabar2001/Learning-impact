import { certKind } from "./kinds";
import { SITE_URL } from "../site";

/** LinkedIn "Add licence or certification" link, pre-filled with the certificate's name, issuer, date, code and URL. */
export function linkedinAddUrl(c: { code: string; kind: string; issued_at: string }, courseTitle: string) {
  const issued = new Date(c.issued_at);
  const verifyUrl = `${SITE_URL}/verify/${c.code}`;
  const q = new URLSearchParams({
    startTask: "CERTIFICATION_NAME",
    name: `${courseTitle}${certKind(c.kind).linkedin}`,
    organizationName: "Learning Impact",
    issueYear: String(issued.getFullYear()),
    issueMonth: String(issued.getMonth() + 1),
    certUrl: verifyUrl,
    certId: c.code,
  });
  return `https://www.linkedin.com/profile/add?${q.toString()}`;
}

export const linkedinShareUrl = (code: string) => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(`${SITE_URL}/verify/${code}`)}`;
