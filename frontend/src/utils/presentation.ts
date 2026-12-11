const number = new Intl.NumberFormat("en-IN");
export const hasStarted = (value: string) => Date.parse(value) <= Date.now();
const eventDate = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});
export const eventDateLabel = (value: string) =>
  `${eventDate.format(new Date(value))} IST`;

export function priceLabel(price: string, quantity = 1) {
  const [whole, fraction = ""] = price.split(".");
  const minor =
    (BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"))) * BigInt(quantity);
  return `₹${number.format(minor / 100n)}.${String(minor % 100n).padStart(2, "0")}`;
}
