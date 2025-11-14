import { cn } from "@/lib/utils";
import { User, Dumbbell, Users, UserCircle, UserSquare } from "lucide-react";

interface BodyTypeCardProps {
  type: 'slim' | 'athletic' | 'average' | 'curvy' | 'stocky';
  selected: boolean;
  onClick: () => void;
}

const bodyTypeConfig = {
  slim: { icon: User, label: "Slim" },
  athletic: { icon: Dumbbell, label: "Athletic" },
  average: { icon: Users, label: "Average" },
  curvy: { icon: UserCircle, label: "Curvy" },
  stocky: { icon: UserSquare, label: "Stocky" }
};

export const BodyTypeCard = ({ type, selected, onClick }: BodyTypeCardProps) => {
  const config = bodyTypeConfig[type];
  const Icon = config.icon;

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex flex-col items-center justify-center p-6 rounded-lg border-2 transition-all hover:scale-105",
        selected 
          ? "border-primary bg-primary/5" 
          : "border-border bg-card hover:border-primary/50"
      )}
    >
      <Icon className={cn("w-12 h-12 mb-2", selected ? "text-primary" : "text-muted-foreground")} />
      <span className={cn("text-sm font-medium", selected ? "text-primary" : "text-foreground")}>
        {config.label}
      </span>
    </button>
  );
};
