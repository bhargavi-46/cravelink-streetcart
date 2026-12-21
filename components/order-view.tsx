"use client";
import { CAMPUSES } from "@/data/campuses";
import { billFor, groupLines, planRoute } from "@/lib/plan";
import { finishOrder, useApp, type Order } from "@/lib/store";
import { LaneMap } from "./lane-map";
import { Button, PoweredBy, Row, Rs } from "./ui";

function headline({ stage, stops, riders }: Order, gate: string): [string, string] {
  if (stage === 0) return ["Order confirmed", riders > 1 ? `${riders} riders dispatched` : "Rider dispatched"];
  if (stage > stops.length) return [`At the ${gate}`, "Go down and collect it"];
  if (stage === stops.length) return ["On the way to you", stops.length > 1 ? "Everything is picked up" : `Picked up from ${stops[0]}`];
  return [`Picked up from ${stops[stage - 1]}`, `Next stop, ${stops[stage]}`];
}

export function OrderView() {
  const { order } = useApp();
  if (!order) return null;
  const campus = CAMPUSES[order.campus];
  const food = order.lines.filter((l) => l.kind === "food");
  const isLane = billFor(campus, order.lines).isLane;
  const plan = isLane ? planRoute(campus, groupLines(food)) : null;
  const { stage, stops } = order;
  const done = stage > stops.length;
  const [title, sub] = headline(order, campus.hostel.toLowerCase());
  const count = order.lines.reduce((n, l) => n + l.qty, 0);
  const steps = [...stops, campus.hostel];

  return (
    <div className="px-5 pt-4 pb-8" id="order-top">
      <div aria-live="polite">
        <h1 className="text-[24px] leading-[30px] font-semibold tracking-[-0.01em]">{title}</h1>
        <p className="mt-1 text-slate">{sub}</p>
      </div>
      {plan && <div className="mt-4"><LaneMap campus={campus} plan={plan.best} at={stage} label="Where the rider is on the lane" /></div>}
      <ol className="mt-5">
        {steps.map((name, i) => {
          const reached = stage > i;
          return (
            <li key={name} className="relative flex items-center gap-3 pb-5 last:pb-0">
              {i < steps.length - 1 && <span className={`absolute top-6 bottom-0 left-[10px] w-[3px] transition-colors duration-300 ${reached ? "bg-flame" : "bg-line"}`} aria-hidden="true" />}
              <span className={`relative size-6 flex-none rounded-full border-[3px] transition-colors duration-300 ${reached ? "border-flame bg-flame" : "border-line bg-surface"}`} aria-hidden="true" />
              <span className={reached ? "font-medium" : "text-slate"}>{name}<span className="sr-only">{reached ? ", done" : ", not yet"}</span></span>
            </li>
          );
        })}
      </ol>
      <dl className="mt-6 space-y-1.5 border-t border-line pt-4">
        <Row label="Order number"><span className="num text-[13px]">{order.id}</span></Row>
        <Row label={`${count} item${count > 1 ? "s" : ""}, pay on delivery`}><Rs n={order.total} /></Row>
      </dl>
      <Button kind={done ? "primary" : "quiet"} className="mt-5 w-full" onClick={finishOrder}>Start another order</Button>
      <div className="mt-4 space-y-1">
        {food.length > 0 && <PoweredBy service="Swiggy" />}
        {order.lines.some((l) => l.kind === "im") && <PoweredBy service="Instamart" />}
        <p className="text-[13px] text-slate">Demo order, with the clock sped up.</p>
      </div>
    </div>
  );
}
