import { Icon } from "@/components/ui/icon";
import { Feature, Section, SectionIntro } from "@/components/ui/layout";
import { formatInt } from "@/lib/format";
import type { RoomProfile } from "@/lib/rooms";

function Measure({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-[10px]">
      <p className="text-caption text-body">{label}</p>
      <p className="text-b3 text-navy">{value}</p>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start gap-6">
      <dt className="min-w-0 flex-1 text-b4 text-body">{label}</dt>
      <dd className="text-right text-b4 text-navy">{value}</dd>
    </div>
  );
}

function EquipmentTile({ icon, label }: { icon: string; label: string }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-[10px] bg-white p-4">
      <Icon name={icon} />
      <p className="text-caption text-navy">{label}</p>
    </div>
  );
}

const m = (v: number) => `${formatInt(v)} m`;

export function RoomInformation({ room }: { room: RoomProfile }) {
  const r = room.live.reading;
  const connected = room.live.online;
  return (
    <Section id="rooms" className="bg-white" innerClassName="flex flex-col gap-9 py-16 md:py-20" label="Room information">
      <SectionIntro
        title="Every room. Every detail. One place."
        lead="Build a clear picture of your storage spaces, from physical capacity to connected equipment."
      />
      <div className="flex flex-col gap-12 lg:flex-row lg:items-center lg:gap-16">
        <div className="flex flex-col gap-7 lg:w-[44%] xl:w-[580px] xl:shrink-0">
          <Feature
            icon={<Icon name="room-fridge" size={28} />}
            title="Know your space"
            text="Room ID, name and location, with length, width, height and storage capacity in one profile."
          />
          <Feature
            icon={<Icon name="room-box" size={28} />}
            title="Store the right products"
            text="Define allowed product categories for each positive or negative room, based on its approved storage conditions."
          />
          <Feature
            icon={<Icon name="room-settings" size={28} />}
            title="Connect your equipment"
            text="Record the cooling system and compressor. See door, power and cooling status alongside available sensors."
          />
          <div className="flex flex-col gap-4 sm:flex-row">
            <div className="flex flex-1 flex-col gap-2 rounded-[6px] bg-blue-50 p-4">
              <p className="text-b4 text-navy">Positive rooms</p>
              <p className="text-caption text-body">Chilled products · Fruits &amp; vegetables</p>
            </div>
            <div className="flex flex-1 flex-col gap-2 rounded-[6px] bg-blue-50 p-4">
              <p className="text-b4 text-navy">Negative rooms</p>
              <p className="text-caption text-body">Frozen products · Meat &amp; more</p>
            </div>
          </div>
        </div>

        <article className="flex min-w-0 flex-1 flex-col gap-6 rounded-[8px] bg-blue-50 p-5 md:p-7" aria-label={`Room profile ${room.code}`}>
          <div className="flex items-start gap-3">
            <Icon name="room-snowflake" size={30} />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <h3 className="text-b3 text-navy">{room.name}</h3>
              <p className="text-caption text-body">
                {room.code} · {room.site}, {room.zone}
              </p>
            </div>
            <p className="text-caption text-blue-700">{room.storageType}</p>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-[6px] bg-white p-5 sm:flex">
            <Measure label="Length" value={m(room.lengthM)} />
            <Measure label="Width" value={m(room.widthM)} />
            <Measure label="Height" value={m(room.heightM)} />
            <Measure label="Volume" value={`${formatInt(room.volumeM3)} m³`} />
          </div>

          <dl className="flex flex-col gap-4">
            <Detail label="Storage capacity" value={`${formatInt(room.capacityKg)} kg`} />
            <Detail label="Allowed products" value={room.allowedProducts.join(" · ")} />
            <Detail label="Cooling system" value={room.coolingSystem} />
            <Detail label="Compressor" value={`${room.compressorRef} · ${connected ? "Connected" : "Not connected"}`} />
          </dl>

          <div className="flex gap-3">
            <EquipmentTile icon="room-door" label={`Door · ${r?.doorOpen ? "Open" : "Closed"}`} />
            <EquipmentTile icon="room-power" label={`Power · ${r?.powerOn === false ? "Off" : "On"}`} />
            <EquipmentTile icon="room-wind" label={`Cooling · ${r?.coolingOn === false ? "Stopped" : "Running"}`} />
          </div>

          <p className="text-caption text-body">Available sensors: {room.sensors.join(" · ")}</p>
          <p className="text-caption text-body">Illustrative room profile</p>
        </article>
      </div>
    </Section>
  );
}
