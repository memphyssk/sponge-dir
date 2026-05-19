"use client";

import * as TabsPrimitive from "@radix-ui/react-tabs";
import type * as React from "react";

import { cn } from "@/lib/utils";

function Tabs({ ...props }: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return <TabsPrimitive.Root {...props} />;
}

function TabsList({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      className={cn(
        "flex items-center p-0.5 bg-ui-hover rounded-md ring-1 ring-inset ring-ui-border",
        className,
      )}
      {...props}
    />
  );
}

function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        "px-3.5 py-1.5 rounded text-[13.5px] font-medium text-zinc-500 hover:text-zinc-900 transition-all duration-200 cursor-default",
        "data-[state=active]:bg-ui-surface data-[state=active]:text-zinc-900 data-[state=active]:shadow-[0_1px_2px_rgba(0,0,0,0.03)]",
        "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-900",
        className,
      )}
      {...props}
    />
  );
}

function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content className={cn("focus-visible:outline-none", className)} {...props} />
  );
}

export { Tabs, TabsContent, TabsList, TabsTrigger };
