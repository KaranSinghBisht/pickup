import { PhoneSlot } from "@/features/phone/phone-slot";

const ALT = "A sunny kitchen. Dana lies under the sink with both hands on a pipe, next to a red toolbox.";

/**
 * Dana's kitchen, rendered in Blender without the phone: an upright picture for phones and a wide one for the rest.
 * The picture always covers its box, and what is placed on it by percentages stays put on it. The live 3D phone
 * starts in the floor slot, where a phone would lean on the toolbox (film/real/site_still.py prints the place).
 */
export function Kitchen() {
  return (
    <div className="absolute inset-x-0 top-0 h-(--kitchen) overflow-hidden bg-desk [container-type:size] lg:h-full">
      <div className="absolute top-0 left-1/2 aspect-9/16 w-[max(100cqw,56.25cqh)] -translate-x-1/2 min-[34rem]:aspect-video min-[34rem]:w-[max(100cqw,177.78cqh)]">
        <picture>
          <source media="(min-width: 34rem)" srcSet="/landing/kitchen-1920.webp 1920w, /landing/kitchen-3840.webp 3840w" sizes="max(100vw, 178vh)" />
          <img
            src="/landing/kitchen-tall-900.webp" srcSet="/landing/kitchen-tall-900.webp 900w, /landing/kitchen-tall-1620.webp 1620w" sizes="100vw"
            alt={ALT} fetchPriority="high" className="size-full"
          />
        </picture>
        <div className="absolute top-[71.5%] left-[26%] h-[6%] w-[16%] min-[34rem]:top-[84%] min-[34rem]:left-[56.7%] min-[34rem]:h-[10.4%] min-[34rem]:w-[7%] lg:group-data-[phone=off]/phone:hidden">
          <PhoneSlot name="floor" still="floor" className="size-full" />
        </div>
      </div>
    </div>
  );
}
