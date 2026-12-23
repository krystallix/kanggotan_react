"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronRight, type LucideIcon } from "lucide-react"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar"

export type NavMainItem = {
  title: string
  url: string
  icon: LucideIcon
  isActive?: boolean
  items?: {
    title: string
    url: string
  }[]
}

export function NavMain({
  label = "Menu",
  items,
}: {
  label?: string
  items: NavMainItem[]
}) {
  const pathname = usePathname()

  if (items.length === 0) return null

  return (
    <SidebarGroup className="px-2 py-1.5">
      <SidebarGroupLabel className="h-6 px-2.5 text-[11px] font-medium text-muted-foreground">
        {label}
      </SidebarGroupLabel>
      <SidebarMenu className="gap-0.5">
        {items.map((item) => {
          const hasMultipleSubItems = (item.items?.length ?? 0) > 1
          const singleSubItem =
            item.items?.length === 1 ? item.items[0] : undefined
          const targetUrl = singleSubItem ? singleSubItem.url : item.url
          const active =
            pathname === targetUrl ||
            (hasMultipleSubItems &&
              item.items?.some((subItem) => pathname === subItem.url))

          if (!hasMultipleSubItems) {
            return (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton
                  asChild
                  tooltip={item.title}
                  isActive={active}
                  className="h-8 rounded-lg px-2.5 text-[13px] font-medium text-muted-foreground transition-colors duration-150 hover:bg-secondary hover:text-foreground data-active:bg-primary/10 data-active:font-semibold data-active:text-primary"
                >
                  <Link href={targetUrl}>
                    <item.icon className="size-3.5" />
                    <span>{item.title}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )
          }

          return (
            <Collapsible
              key={item.title}
              asChild
              defaultOpen={active || item.isActive}
            >
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  tooltip={item.title}
                  isActive={active}
                  className="h-8 rounded-lg px-2.5 text-[13px] font-medium text-muted-foreground transition-colors duration-150 hover:bg-secondary hover:text-foreground data-active:bg-primary/10 data-active:font-semibold data-active:text-primary"
                >
                  <Link href={item.url}>
                    <item.icon className="size-3.5" />
                    <span>{item.title}</span>
                  </Link>
                </SidebarMenuButton>
                <CollapsibleTrigger asChild>
                  <SidebarMenuAction className="right-1.5 top-1.5 rounded-md text-muted-foreground transition-all hover:bg-secondary hover:text-foreground data-[state=open]:rotate-90">
                    <ChevronRight className="size-3.5" />
                    <span className="sr-only">Toggle</span>
                  </SidebarMenuAction>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <SidebarMenuSub className="mx-2.5 my-1 gap-0.5 border-l border-border pl-2.5">
                    {item.items?.map((subItem) => {
                      const subActive = pathname === subItem.url
                      return (
                        <SidebarMenuSubItem key={subItem.title}>
                          <SidebarMenuSubButton
                            asChild
                            isActive={subActive}
                            className="h-7 rounded-md px-2.5 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground data-active:bg-primary/10 data-active:font-semibold data-active:text-primary"
                          >
                            <Link href={subItem.url}>
                              <span>{subItem.title}</span>
                            </Link>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      )
                    })}
                  </SidebarMenuSub>
                </CollapsibleContent>
              </SidebarMenuItem>
            </Collapsible>
          )
        })}
      </SidebarMenu>
    </SidebarGroup>
  )
}
