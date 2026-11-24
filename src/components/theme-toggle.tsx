"use client";
import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
export function ModeToggle({ className = "" }: { className?: string }) {
    const { setTheme, resolvedTheme } = useTheme();
    const [mounted, setMounted] = React.useState(false);
    React.useEffect(() => {
        setMounted(true);
    }, []);
    if (!mounted) {
        return (<Button type="button" variant="ghost" size="icon" className={`text-foreground/80 hover:text-primary hover:bg-primary/10 ${className}`}>
            <Sun className="h-5 w-5"/>
            <span className="sr-only">Toggle theme</span>
        </Button>);
    }
    return (<Button type="button" variant="ghost" size="icon" title={resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"} aria-pressed={resolvedTheme === "dark"} onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")} className={`text-foreground/80 hover:text-primary hover:bg-primary/10 ${className}`}>
      {resolvedTheme === 'dark' ? <Sun className="h-5 w-5"/> : <Moon className="h-5 w-5"/>}
      <span className="sr-only">Toggle theme</span>
    </Button>);
}
