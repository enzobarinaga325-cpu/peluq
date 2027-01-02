import { MARCA } from "@/lib/marca";
import { Poste } from "./Poste";
import { cx } from "./ui";

export const Marca = ({ className }: { className?: string }) => <span className={cx("titulo marca inline-flex items-center gap-2.5 text-[2.1rem] leading-none", className)}><Poste ancho={13} alto={32} liso /> {MARCA}</span>;
