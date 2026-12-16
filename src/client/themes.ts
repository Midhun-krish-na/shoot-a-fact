export type LightPalette = {
  shell: string;
  surface: string;
  subtleCard: string;
  button: string;
  primaryButton: string;
  accentText: string;
  accentBorder: string;
};

export const LIGHT_THEME: LightPalette = {
  shell: 'h-[100dvh] w-full overflow-hidden bg-[#f7f6f2] text-zinc-900',
  surface: 'bg-white border-[#e5e2dc] text-zinc-900',
  subtleCard: 'bg-[#fcfbf8] border-[#e5e2dc]',
  button:
    'bg-[#f7f6f2] border-[#dcd7cd] text-zinc-800 hover:bg-[#efece5]',
  primaryButton:
    'bg-[#f59e0b] border-[#d97706] text-zinc-950 font-semibold hover:bg-[#eab308]',
  accentText: 'text-amber-700',
  accentBorder: 'border-amber-500',
};