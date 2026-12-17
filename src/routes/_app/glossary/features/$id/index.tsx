import NiceModal from "@ebay/nice-modal-react";
import {
  Box,
  Button,
  Flex,
  Heading,
  Link as RadixLink,
  Text,
} from "@radix-ui/themes";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { PiPencil, PiTrash } from "react-icons/pi";
import { Fragment } from "react/jsx-runtime";
import { AnnotationBubbleWrap } from "../../../../../components/annotations/AnnotationBubbleWrap";
import { CuratorOnly } from "../../../../../components/CuratorOnly";
import { MediaImage } from "../../../../../components/MediaImage";
import { ConfirmDeleteModal } from "../../../../../components/dialogs/ConfirmDeleteModal";
import { FeatureSemanticsIcon } from "../../../../../components/icons/modular/FeatureSemanticsIcon";
import { featureQueries } from "../../../../../lib/queries/featureQueries";
import { deleteFeatureFn } from "../../../../../lib/server-fns/features/deleteFeatureFn";
import { toast } from "../../../../../lib/utils/toast";
import { SEMANTICS_OPTIONS } from "../-SemanticsField";

export const Route = createFileRoute("/_app/glossary/features/$id/")({
  component: RouteComponent,
});

function RouteComponent() {
  const { id } = Route.useParams();
  const { data: feature } = useSuspenseQuery(featureQueries.detail(id));
  const search = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const serverDelete = useServerFn(deleteFeatureFn);

  const handleFeatureDeleteClick = () => {
    NiceModal.show(ConfirmDeleteModal, {
      label: feature.label,
      itemType: "feature",
      onConfirm: async () => {
        try {
          await serverDelete({ data: { id: feature.id } });
          // Leave first, so the unmounted detail isn't refetched (404) by the invalidation
          await navigate({
            to: "/glossary/features",
            search,
          });
          qc.removeQueries({
            queryKey: featureQueries.keyAllFor(feature.id),
          });
          qc.invalidateQueries({ queryKey: featureQueries.keyAll() });
          toast({
            variant: "success",
            description: `Feature "${feature.label}" deleted successfully.`,
          });
        } catch {
          toast({
            variant: "error",
            description: `Failed to delete feature "${feature.label}".`,
          });
        }
      },
    });
  };

  return (
    <Box>
      <Flex justify="between">
        <Heading size="6">{feature.label}</Heading>
        <CuratorOnly>
          <Flex gap="2">
            <Button asChild size="1">
              <Link
                to="/glossary/features/$id/edit"
                params={{ id: feature.id }}
                // Carried through editing, so Save/Cancel return to the same view
                search={true}
              >
                <PiPencil />
                Edit
              </Link>
            </Button>
            <Button size="1" onClick={handleFeatureDeleteClick} color="tomato">
              <PiTrash />
              Delete
            </Button>
          </Flex>
        </CuratorOnly>
      </Flex>
      <Flex gap="1" align="center" mb="2">
        <Text color="gray" size="2" asChild>
          <FeatureSemanticsIcon semantics={feature.semantics} />
        </Text>
        <Text size="2" color="gray">
          {SEMANTICS_OPTIONS[feature.semantics].label} ·{" "}
          {feature.fieldDiagnosable
            ? "Field-diagnosable"
            : "Not field-diagnosable"}
        </Text>
      </Flex>
      <Box mb="3">
        {feature.description ? (
          <Text>{feature.description}</Text>
        ) : (
          <Text color="gray">No description available.</Text>
        )}
      </Box>
      {feature.media && (
        <AnnotationBubbleWrap media={feature.media} spacing="1">
          <Box mb="3">
            <MediaImage
              media={feature.media}
              sizes="128px"
              coverAspect={1}
              alt={feature.media.title}
              style={{
                width: "128px",
                height: "128px",
                objectFit: "cover",
                borderRadius: "var(--radius-2)",
              }}
            />
          </Box>
        </AnnotationBubbleWrap>
      )}
      <Box mb="3">
        <Heading size="4" mb="1">
          Hierarchy
        </Heading>
        <Text as="p">
          Parent:{" "}
          {feature.parentFeature ? (
            <RadixLink asChild>
              <Link
                to="/glossary/features/$id"
                params={{ id: feature.parentFeature.id }}
              >
                {feature.parentFeature.label}
              </Link>
            </RadixLink>
          ) : (
            <Text color="gray">None</Text>
          )}
        </Text>
        <Text as="span">Subfeatures ({feature.subFeatures.length}): </Text>
        {feature.subFeatures.length > 0 ? (
          feature.subFeatures.map((sub, idx) => (
            <Fragment key={sub.id}>
              <RadixLink asChild>
                <Link to="/glossary/features/$id" params={{ id: sub.id }}>
                  {sub.label}
                </Link>
              </RadixLink>
              <Text>{idx < feature.subFeatures.length - 1 && ", "}</Text>
            </Fragment>
          ))
        ) : (
          <Text color="gray">No subfeatures.</Text>
        )}
      </Box>
      <Box mb="3">
        <Heading size="4" mb="1">
          Linked Characters
        </Heading>
        {feature.characters.length > 0 ? (
          feature.characters.map((char) => (
            <Flex key={char.id} gap="2">
              <RadixLink asChild>
                <Link to="/glossary/characters/$id" params={{ id: char.id }}>
                  {char.label}
                </Link>
              </RadixLink>
              {char.description && (
                <>
                  <Text>—</Text>
                  <Text> {char.description}</Text>
                </>
              )}
            </Flex>
          ))
        ) : (
          <Text color="gray">No linked characters.</Text>
        )}
      </Box>
    </Box>
  );
}
