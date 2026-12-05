/** Shared class strings for the Figma button and field styles. */
export const btn = {
  base: "inline-flex h-14 items-center justify-center rounded-[10px] px-5 text-b4 transition-[filter,opacity] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-60",
  primary: "bg-btn text-btn-text",
  soft: "bg-btn-soft text-btn-soft-text",
  onPanel: "bg-btn-on-panel text-navy",
};

export const field = {
  label: "mb-[10px] block text-b4 text-heading",
  input:
    "h-[58px] w-full rounded-[10px] border border-line bg-transparent px-[15px] text-b4 text-heading placeholder:text-body outline-none transition-colors focus:border-blue-600 aria-invalid:border-warn",
  error: "mt-1.5 block text-caption text-warn",
};

export const container = "mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-[60px]";
