import { createContext, type HTMLAttributes } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Verified visitor invitation fetched by the parent; compositions never fetch one. */
export const HomeCommunityInviteContext = createContext<string | null>(null);

export function HomeCommunitySection({ invite, title, description, buttonLabel, previewMode, sectionProps, showButton = true }: {
  invite: string; title: string; description: string; buttonLabel: string; previewMode?: boolean;
  sectionProps?: HTMLAttributes<HTMLElement>; showButton?: boolean;
}) {
  if (!invite) return null;
  return (
    <section {...sectionProps} aria-labelledby="home-community-heading" className={cn("border-b border-border", sectionProps?.className)}>
      <div className="mx-auto flex max-w-5xl flex-col items-start gap-5 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 id="home-community-heading" className="text-2xl font-semibold tracking-tight">{title}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{description}</p>
        </div>
        {!showButton ? null : previewMode ? (
          <Button disabled>{buttonLabel}</Button>
        ) : (
          <Button asChild>
            <a href={invite} target="_blank" rel="noopener noreferrer">
              {buttonLabel}<ArrowRight aria-hidden="true" className="h-4 w-4" />
            </a>
          </Button>
        )}
      </div>
    </section>
  );
}
