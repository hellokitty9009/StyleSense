import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { X } from "lucide-react";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";

interface BrandMultiSelectProps {
  value: string[];
  onChange: (brands: string[]) => void;
}

const PRESET_BRANDS = [
  "Zara", "H&M", "Uniqlo", "Gap", "Levi's",
  "Nike", "Adidas", "Puma", "Under Armour",
  "Roadster", "Highlander", "Allen Solly", "Peter England",
  "US Polo", "Jack & Jones", "Flying Machine",
  "Mango", "Forever 21", "Pull&Bear"
];

export const BrandMultiSelect = ({ value, onChange }: BrandMultiSelectProps) => {
  const [open, setOpen] = useState(false);
  const [customBrand, setCustomBrand] = useState("");

  const addBrand = (brand: string) => {
    if (!value.includes(brand)) {
      onChange([...value, brand]);
    }
  };

  const removeBrand = (brand: string) => {
    onChange(value.filter(b => b !== brand));
  };

  const addCustomBrand = () => {
    if (customBrand && !value.includes(customBrand)) {
      onChange([...value, customBrand]);
      setCustomBrand("");
    }
  };

  return (
    <div className="space-y-3">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" className="w-full justify-start">
            {value.length === 0 ? "Select brands..." : `${value.length} brands selected`}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[400px] p-0" align="start">
          <Command>
            <CommandInput placeholder="Search brands..." />
            <CommandList>
              <CommandEmpty>No brands found.</CommandEmpty>
              <CommandGroup>
                {PRESET_BRANDS.map((brand) => (
                  <CommandItem
                    key={brand}
                    onSelect={() => {
                      addBrand(brand);
                      setOpen(false);
                    }}
                  >
                    {brand}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      <div className="flex gap-2">
        <Input
          placeholder="Add custom brand..."
          value={customBrand}
          onChange={(e) => setCustomBrand(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addCustomBrand();
            }
          }}
        />
        <Button type="button" onClick={addCustomBrand} variant="secondary">
          Add
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {value.map((brand) => (
          <Badge key={brand} variant="secondary" className="pl-3 pr-2">
            {brand}
            <button
              type="button"
              onClick={() => removeBrand(brand)}
              className="ml-2 hover:text-destructive"
            >
              <X className="w-3 h-3" />
            </button>
          </Badge>
        ))}
      </div>
    </div>
  );
};
