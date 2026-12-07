"use client";
export function PrintCvButton() {
  return <button type="button" onClick={()=>window.print()} className="print-hide rounded-md border border-[#0b9cbb] px-5 py-3 text-sm font-semibold text-[#087e99] hover:bg-[#eef9fb]">Print / Save as PDF</button>;
}
