import * as React from "react";
import { Eye, EyeOff } from "lucide-react";

import { IconButton } from "@/components/ui/button";
import { Input, type InputProps } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface PasswordInputProps extends Omit<InputProps, "type"> {
  wrapperClassName?: string;
}

export const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  ({ className, wrapperClassName, disabled, ...props }, ref) => {
    const [revealed, setRevealed] = React.useState(false);

    return (
      <div className={cn("relative flex items-center", wrapperClassName)}>
        <Input
          ref={ref}
          type={revealed ? "text" : "password"}
          disabled={disabled}
          className={cn("pr-10", className)}
          {...props}
        />
        <IconButton
          type="button"
          size="icon-sm"
          variant="ghost"
          disabled={disabled}
          aria-label={revealed ? "Hide password" : "Show password"}
          aria-pressed={revealed}
          onClick={() => setRevealed((prev) => !prev)}
          className="absolute right-1 text-text-secondary hover:bg-transparent hover:text-text-primary"
        >
          {revealed ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </IconButton>
      </div>
    );
  },
);
PasswordInput.displayName = "PasswordInput";
