import Image from "next/image";

/** Logotipo oficial idéntico al entregado a Eliezer en el kit de identidad. */
export function BrandMark({ inverse = false }: { inverse?: boolean }) {
  return <div className={`brandMark brandMarkV4 ${inverse ? "brandMarkInverse" : ""}`}>
    <Image
      className="brandOfficialImage"
      src={inverse ? "/brand/sinertegia_logo_horizontal_oscuro.png" : "/brand/sinertegia_logo_horizontal_claro.png"}
      alt="Sinertegia Launch"
      width={980}
      height={270}
      priority
    />
  </div>;
}
