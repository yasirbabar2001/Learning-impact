import { currentUser } from "@/lib/portal/auth";
import { lmsAccessFor, MANAGERS } from "@/lib/portal/lms";
import { xlsx } from "@/lib/xlsx";

export const dynamic = "force-dynamic";

/** The Excel template for bulk employee registration. */
export async function GET() {
  const user = await currentUser();
  const a = user ? lmsAccessFor(user) : null;
  if (!a || !MANAGERS.includes(a.role)) return new Response("Unauthorized", { status: 401 });
  const file = xlsx(
    "Employees",
    ["Name", "Email", "Employee ID", "Department", "Job title", "Role", "New hire", "Hire date"],
    [
      ["Ayesha Khan", "ayesha.khan@yourcompany.com", "E-1001", "Finance", "Analyst", "Employee", "Yes", new Date()],
      ["Bilal Ahmed", "bilal.ahmed@yourcompany.com", "E-1002", "Sales", "Area Manager", "Employee", "No", null],
      ["Sana Iqbal", "sana.iqbal@yourcompany.com", "E-1003", "Human Resources", "HR Business Partner", "HR", "No", null],
    ],
  );
  return new Response(Buffer.from(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="Learning-Impact-employees-template.xlsx"',
      "Cache-Control": "no-store",
    },
  });
}
