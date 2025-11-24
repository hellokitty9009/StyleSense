import { Badge } from "@/components/ui/badge";

interface ConfidenceBadgeProps {
  confidence: 'low' | 'medium' | 'high';
  className?: string;
}

export const ConfidenceBadge = ({ confidence, className = "" }: ConfidenceBadgeProps) => {
  const getConfidenceStyles = () => {
    switch (confidence) {
      case 'high':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
      case 'low':
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
    }
  };

  return (
    <Badge className={`${getConfidenceStyles()} ${className}`}>
      {confidence} confidence
    </Badge>
  );
};
