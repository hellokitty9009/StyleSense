import { CheckCircle2, Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface DataQualityBadgeProps {
  quality: 'solid' | 'sparse';
}

export const DataQualityBadge = ({ quality }: DataQualityBadgeProps) => {
  if (quality === 'solid') {
    return (
      <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 dark:bg-green-950 dark:text-green-300 dark:border-green-800">
        <CheckCircle2 className="w-3 h-3 mr-1" />
        Compelling Evidence
      </Badge>
    );
  }

  return (
    <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800">
      <Info className="w-3 h-3 mr-1" />
      Sparse/Inconclusive Evidence
    </Badge>
  );
};
