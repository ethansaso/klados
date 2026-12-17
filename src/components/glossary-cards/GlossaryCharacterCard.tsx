import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { characterQueries } from "../../lib/queries/characterQueries";
import { GlossaryCard } from "./GlossaryCard";

interface Props {
  id: number;
  children: React.ReactNode;
}

export const GlossaryCharacterCard: React.FC<Props> = ({ id, children }) => {
  const [open, setOpen] = useState(false);
  const { data: character } = useQuery({
    ...characterQueries.detail(id),
    enabled: open,
  });

  return (
    <GlossaryCard
      info={
        character && {
          title: character.label,
          description: character.description,
          media: character.media,
        }
      }
      onOpenChange={setOpen}
    >
      {children}
    </GlossaryCard>
  );
};
