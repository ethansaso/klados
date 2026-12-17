import { Flex, Text } from "@radix-ui/themes";
import { useQuery } from "@tanstack/react-query";
import { ReactFlow, useEdgesState, useNodesState } from "@xyflow/react";
import { themeQueries } from "../../../lib/queries/themeQueries";
import { DEFAULT_THEME } from "../../../lib/utils/theme";
import LogoBackground from "../bg/LogoBackground";
import { demoEdges, demoNodes } from "./demoData";
import { demoEdgeTypes, demoNodeTypes } from "./demoTypes";

export const GuideDemoCanvas = () => {
  const [nodes, , onNodesChange] = useNodesState(demoNodes);
  const [edges, , onEdgesChange] = useEdgesState(demoEdges);
  const { data: theme } = useQuery(themeQueries.current());

  return (
    <Flex
      direction="column"
      width="100%"
      height={{ initial: "300px", sm: "400px" }}
      className="rf-demo__wrapper"
    >
      <ReactFlow
        className="rf-demo__canvas"
        colorMode={theme ?? DEFAULT_THEME}
        nodes={nodes}
        edges={edges}
        nodeTypes={demoNodeTypes}
        edgeTypes={demoEdgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onBeforeDelete={async () => false}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        panOnDrag={false}
        panOnScroll={false}
        zoomOnPinch={false}
        zoomOnDoubleClick={false}
        zoomOnScroll={false}
        preventScrolling={false}
        fitView
        minZoom={0.2}
        proOptions={{ hideAttribution: true }}
      >
        <LogoBackground />
      </ReactFlow>
      <Text color="gray" size="1" align="right" mt="2">
        * simplified data for illustrative purposes only
      </Text>
    </Flex>
  );
};
