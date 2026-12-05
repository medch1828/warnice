/** Shared class lists for interactive controls. */

const focus =
  "outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 focus-visible:ring-offset-blue-50";

/** Dark navy button (Book a demo →, + Add shipment, Request my demo →). */
export const btnPrimary = `inline-flex items-center justify-center gap-2 rounded-[6px] bg-navy text-b4 text-blue-50 transition-[background-color,transform,opacity] duration-150 hover:bg-blue-900 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 ${focus}`;

/** Light button used on the navy header. */
export const btnLight = `inline-flex items-center justify-center rounded-[6px] bg-blue-50 text-b4 text-navy transition-[background-color,transform] duration-150 hover:bg-white active:scale-[0.98] ${focus}`;

/** Text link. */
export const link = `rounded-[2px] transition-colors duration-150 ${focus}`;

/** Form field box (white, 1 px blue-100 border, 5 px radius, 16 px padding). */
export const field =
  "w-full rounded-[5px] border border-blue-100 bg-white p-4 text-b4 text-navy placeholder:text-body transition-[border-color,box-shadow] duration-150 outline-none hover:border-blue-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger/15";

export { focus };
