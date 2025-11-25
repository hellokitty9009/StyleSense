import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

interface MaterialSelectProps {
  value: string[];
  onChange: (materials: string[]) => void;
}

const MATERIAL_OPTIONS = [
  "Cotton",
  "Linen",
  "Polyester",
  "Viscose / Rayon",
  "Modal",
  "Spandex / Elastane",
  "Nylon",
  "Wool",
  "Acrylic",
  "Denim",
  "Twill",
  "Corduroy",
  "Fleece",
  "Silk",
  "Satin",
  "Chiffon",
  "Georgette",
  "Jersey Knit",
  "Terry / French Terry"
];

export const MaterialSelect = ({ value, onChange }: MaterialSelectProps) => {
  const toggleMaterial = (material: string) => {
    if (value.includes(material)) {
      onChange(value.filter(m => m !== material));
    } else {
      onChange([...value, material]);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {MATERIAL_OPTIONS.map((material) => (
          <div key={material} className="flex items-center space-x-2">
            <Checkbox
              id={material}
              checked={value.includes(material)}
              onCheckedChange={() => toggleMaterial(material)}
            />
            <Label
              htmlFor={material}
              className="text-sm font-normal cursor-pointer"
            >
              {material}
            </Label>
          </div>
        ))}
      </div>

      {value.length > 0 && (
        <div className="pt-4 border-t">
          <p className="text-sm text-muted-foreground mb-2">
            Selected materials ({value.length}):
          </p>
          <div className="flex flex-wrap gap-2">
            {value.map((material) => (
              <Badge key={material} variant="secondary">
                {material}
              </Badge>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
