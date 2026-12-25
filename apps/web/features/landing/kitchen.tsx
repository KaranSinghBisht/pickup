import { PhoneSlot } from "@/features/phone/phone-slot";

/** The picture always covers its box, and what is placed on it by percentages stays put on it. */
const COVER = "absolute top-0 left-1/2 -translate-x-1/2";

/**
 * Dana's kitchen, rendered in Blender without the phone. The live 3D one starts in the floor slot, which marks
 * where a phone leans on the toolbox (film/real/site_still.py prints the place).
 */
export function Kitchen() {
  return (
    <div className="absolute inset-x-0 top-0 h-(--kitchen) overflow-hidden bg-desk [container-type:size] lg:h-full">
      <div className={`${COVER} aspect-video w-[max(100cqw,177.78cqh)] max-lg:hidden`}>
        <img
          src="/landing/kitchen-1920.webp" srcSet="/landing/kitchen-1920.webp 1920w, /landing/kitchen-3840.webp 3840w" sizes="max(100vw, 178vh)" fetchPriority="high"
          alt="A sunny kitchen. Dana lies under the sink with both hands on a pipe, next to a red toolbox." className="size-full"
        />
        <div className="absolute top-[84%] left-[56.7%] h-[10.4%] w-[7%]"><PhoneSlot name="floor" className="size-full" /></div>
      </div>
      <div className={`${COVER} aspect-9/16 w-[max(100cqw,46cqh)] lg:hidden`}>
        <img
          src="/landing/kitchen-tall-900.webp" srcSet="/landing/kitchen-tall-900.webp 900w, /landing/kitchen-tall-1620.webp 1620w" sizes="max(100vw, 57vh)" fetchPriority="high"
          alt="A sunny kitchen. Dana lies under the sink with both hands on a pipe, next to a red toolbox." className="size-full"
        />
        <div className="absolute top-[71.5%] left-[26%] h-[6%] w-[16%]"><PhoneSlot name="floor" still="floor" className="size-full" /></div>
      </div>
    </div>
  );
}
