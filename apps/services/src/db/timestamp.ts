import { customType } from "drizzle-orm/pg-core";

export const timestamp = customType<{ data: string; driverData: string }>({
  dataType: () => "timestamp",
  fromDriver: (value) => value.replace("T", " ").replace(/(\d{2}:\d{2}:\d{2})\.\d+/, "$1"),
});
