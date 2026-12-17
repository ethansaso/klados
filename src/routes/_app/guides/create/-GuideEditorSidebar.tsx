import { zodResolver } from "@hookform/resolvers/zod";
import {
  Box,
  Button,
  Card,
  Flex,
  Heading,
  Select,
  TextField,
} from "@radix-ui/themes";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Label } from "radix-ui";
import { useMemo, useState } from "react";
import {
  Controller,
  type SubmitHandler,
  useForm,
  useWatch,
} from "react-hook-form";
import { AdminOnly } from "../../../../components/AdminOnly";
import { SelectCombobox } from "../../../../components/inputs/combobox/SelectCombobox";
import type { ComboboxOption } from "../../../../components/inputs/combobox/types";
import {
  a11yProps,
  ConditionalAlert,
} from "../../../../components/inputs/ConditionalAlert";
import { useGuideEditorStore } from "../../../../components/react-flow-guides/editor/data/useGuideEditorStore";
import {
  type KeyGenerationInput,
  KeyGenerationInputSchema,
} from "../../../../keygen/ioTypes";
import { taxonQueries } from "../../../../lib/queries/taxonQueries";
import { generateGuideFn } from "../../../../lib/server-fns/guides/generateGuideFn";
import { saveGuideFn } from "../../../../lib/server-fns/guides/saveGuideFn";
import { capitalizeFirstLetter } from "../../../../lib/utils/formatting/casing";
import { formatTaxonName } from "../../../../lib/utils/formatting/formatTaxonName";
import { getErrorMessage } from "../../../../lib/utils/getErrorMessage";
import { toast } from "../../../../lib/utils/toast";
import { Route } from "./index";

export const GuideEditorSidebar = () => {
  // Pull initial taxon ID from route search params (e.g. referral from taxon page)
  const { initialId } = Route.useSearch();

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(KeyGenerationInputSchema),
    defaultValues: {
      taxonId: initialId,
      options: {
        keyShape: "balanced",
        maxBranches: 5,
      },
    },
  });
  const [taxonQ, setTaxonQ] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const serverGenerateGuideFn = useServerFn(generateGuideFn);
  const serverSaveFn = useServerFn(saveGuideFn);

  // editor store hooks
  const initFromGeneratedGuide = useGuideEditorStore(
    (s) => s.initFromGeneratedGuide,
  );
  const updateMeta = useGuideEditorStore((s) => s.updateMeta);
  const toSavePayload = useGuideEditorStore((s) => s.toSavePayload);
  const markSaved = useGuideEditorStore((s) => s.markSaved);

  const { data: taxaResp, isFetching: taxaLoading } = useQuery({
    ...taxonQueries.list(1, 10, { q: taxonQ, status: "active" }),
    placeholderData: keepPreviousData,
  });
  const [pickedTaxon, setPickedTaxon] = useState<ComboboxOption | null>(null);
  const taxaOptions = useMemo<ComboboxOption[]>(() => {
    const items = taxaResp?.items ?? [];
    return items.reduce<ComboboxOption[]>((acc, i) => {
      acc.push({
        id: i.id,
        label: formatTaxonName(i.rank, i.acceptedName, "never"),
        hint: i.rank,
      });
      return acc;
    }, []);
  }, [taxaResp]);
  const taxonIdVal = useWatch({ control, name: "taxonId" });
  // The referral's taxon is only known once a result includes it
  const taxonSelected = useMemo<ComboboxOption | null>(() => {
    if (!taxonIdVal) return null;
    if (pickedTaxon?.id === Number(taxonIdVal)) return pickedTaxon;
    return taxaOptions.find((o) => o.id === Number(taxonIdVal)) ?? null;
  }, [taxonIdVal, pickedTaxon, taxaOptions]);

  const handleGenerateGuide: SubmitHandler<KeyGenerationInput> = async (
    data,
  ) => {
    if (!taxonIdVal) return;

    setIsSubmitting(true);

    try {
      const result = await serverGenerateGuideFn({
        data,
      });

      if (!result || !result.graph) {
        throw new Error("No data returned from guide generator.");
      }

      // 1) initialize the editor store with the generated graph
      initFromGeneratedGuide({
        rootTaxonId: data.taxonId,
        graph: result.graph,
      });

      // 2) set default metadata for new guides
      updateMeta({ name: "Untitled", description: "" });
    } catch (error) {
      toast({
        variant: "error",
        description: getErrorMessage(error),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveGuide = async () => {
    const payload = toSavePayload();

    if (!payload) {
      toast({
        variant: "error",
        description: "No guide to save",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await serverSaveFn({
        data: payload,
      });

      if (result?.id) {
        markSaved(result.id);
        toast({
          variant: "success",
          description: `Guide saved successfully (ID: ${result.id})`,
        });
      }
    } catch (error) {
      toast({
        variant: "error",
        description: getErrorMessage(error),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card asChild>
      <aside className="guide-editor-sidebar">
        <form
          className="guide-editor-sidebar__form"
          onSubmit={handleSubmit(handleGenerateGuide)}
        >
          <section>
            <Heading size="3" mb="4">
              Guide Editor
            </Heading>

            <Box mb="3">
              <Flex justify="between" align="baseline" mb="1">
                <Label.Root htmlFor="taxon-id">Root Taxon</Label.Root>
                <ConditionalAlert
                  id="taxon-id-error"
                  message={errors.taxonId?.message}
                />
              </Flex>
              <Controller
                control={control}
                name="taxonId"
                render={({ field }) => (
                  <SelectCombobox.Root
                    id="taxon-id"
                    value={taxonSelected}
                    onValueChange={(opt) => {
                      setPickedTaxon(opt);
                      field.onChange(opt ? Number(opt.id) : null);
                    }}
                    options={taxaOptions}
                    onQueryChange={setTaxonQ}
                    loading={taxaLoading}
                  >
                    <SelectCombobox.Trigger
                      placeholder="Select root taxon..."
                      {...a11yProps("taxon-id-error", !!errors.taxonId)}
                    />
                    <SelectCombobox.Content>
                      <SelectCombobox.Input placeholder="Search taxa..." />
                      <SelectCombobox.List />
                    </SelectCombobox.Content>
                  </SelectCombobox.Root>
                )}
              />
            </Box>

            <Box mb="3">
              <Flex justify="between" align="baseline" mb="1">
                <Label.Root htmlFor="options.keyShape">Branch Shape</Label.Root>
                <ConditionalAlert
                  id="options.keyShape-error"
                  message={errors.options?.keyShape?.message}
                />
              </Flex>
              <Controller
                name="options.keyShape"
                control={control}
                render={({ field: { value, onChange } }) => (
                  <Select.Root
                    value={value}
                    onValueChange={(v) => onChange(v as typeof value)}
                  >
                    <Select.Trigger id="options.keyShape">
                      {capitalizeFirstLetter(value!)}
                    </Select.Trigger>
                    <Select.Content>
                      <Select.Item value="balanced">Balanced</Select.Item>
                      <Select.Item value="lopsided">Lopsided</Select.Item>
                    </Select.Content>
                  </Select.Root>
                )}
              />
            </Box>
            <Box mb="3">
              <Flex justify="between" align="baseline" mb="1">
                <Label.Root htmlFor="options.maxBranches">
                  Max branches per couplet
                </Label.Root>
                <ConditionalAlert
                  id="options.maxBranches-error"
                  message={errors.options?.maxBranches?.message}
                />
              </Flex>
              <Controller
                name="options.maxBranches"
                control={control}
                render={({ field: { value, onChange } }) => (
                  <TextField.Root
                    id="options.maxBranches"
                    type="number"
                    value={value}
                    onChange={onChange}
                    min={2}
                    max={10}
                    {...a11yProps(
                      "options.maxBranches-error",
                      !!errors.options?.maxBranches,
                    )}
                  />
                )}
              />
            </Box>
          </section>
          <section>
            <Box asChild width="100%">
              <Button
                type="submit"
                disabled={!taxonIdVal || isSubmitting}
                loading={isSubmitting}
              >
                Generate Guide
              </Button>
            </Box>
            <AdminOnly>
              <Box asChild width="100%" mt="1">
                <Button
                  type="button"
                  color="tomato"
                  onClick={handleSaveGuide}
                  disabled={isSubmitting}
                  loading={isSubmitting}
                >
                  Save Guide (DEV ONLY)
                </Button>
              </Box>
            </AdminOnly>
          </section>
        </form>
      </aside>
    </Card>
  );
};
