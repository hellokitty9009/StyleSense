import { ReactNode, useState } from "react";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown } from "lucide-react";
import { ConfidenceBadge } from "./ConfidenceBadge";
import { DataQualityBadge } from "./DataQualityBadge";

interface FlashCardProps {
  icon: ReactNode;
  title: string;
  summary: string;
  confidence: 'low' | 'medium' | 'high';
  dataQuality?: 'solid' | 'sparse';
  why: string;
  detailedEvidence?: string[];
  additionalContent?: ReactNode;
}

export const FlashCard = ({
  icon,
  title,
  summary,
  confidence,
  dataQuality,
  why,
  detailedEvidence = [],
  additionalContent
}: FlashCardProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const evidenceCount = detailedEvidence.length;

  return (
    <Card className="p-6 h-full">
      <div className="flex items-start gap-4">
        <div className="text-primary mt-1">{icon}</div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <h3 className="text-xl font-semibold">{title}</h3>
            {dataQuality ? (
              <DataQualityBadge quality={dataQuality} />
            ) : (
              <ConfidenceBadge confidence={confidence} />
            )}
          </div>
          
          <div className="space-y-3">
            <div>
              <p className="font-medium text-sm text-muted-foreground mb-1">Summary:</p>
              <p className="text-base">{summary}</p>
            </div>
            
            <div>
              <p className="font-medium text-sm text-muted-foreground mb-1">Why:</p>
              <p className="text-sm">{why}</p>
            </div>
          </div>

          {(evidenceCount > 0 || additionalContent) && (
            <Collapsible open={isOpen} onOpenChange={setIsOpen} className="mt-4">
              <CollapsibleTrigger className="flex items-center gap-2 text-sm text-primary hover:underline">
                <span>
                  View Details
                  {evidenceCount > 0 && ` (${evidenceCount} evidence point${evidenceCount !== 1 ? 's' : ''})`}
                </span>
                <ChevronDown 
                  className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                />
              </CollapsibleTrigger>
              
              <CollapsibleContent className="mt-3 space-y-3">
                {detailedEvidence.length > 0 && (
                  <div className="bg-muted p-4 rounded-lg">
                    <p className="font-medium text-sm mb-2">Detailed Evidence:</p>
                    <ul className="space-y-2">
                      {detailedEvidence.map((evidence, idx) => (
                        <li key={idx} className="text-sm flex items-start gap-2">
                          <span className="text-primary mt-0.5">•</span>
                          <span>{evidence}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                
                {additionalContent}
              </CollapsibleContent>
            </Collapsible>
          )}
        </div>
      </div>
    </Card>
  );
};
