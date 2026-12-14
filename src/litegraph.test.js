describe("register node types", () => {
    let lg;
    let Sum;

    beforeEach(() => {
        jest.resetModules();
        lg = require("./litegraph");
        Sum = function Sum() {
            this.addInput("a", "number");
            this.addInput("b", "number");
            this.addOutput("sum", "number");
        };
        Sum.prototype.onExecute = function (a, b) {
            this.setOutputData(0, a + b);
        };
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test("normal case", () => {
        lg.LiteGraph.registerNodeType("math/sum", Sum);

        let node = lg.LiteGraph.registered_node_types["math/sum"];
        expect(node).toBeTruthy();
        expect(node.type).toBe("math/sum");
        expect(node.title).toBe("Sum");
        expect(node.category).toBe("math");
        expect(node.prototype.configure).toBe(
            lg.LGraphNode.prototype.configure
        );
    });

    test("callback triggers", () => {
        const consoleSpy = jest
            .spyOn(console, "log")
            .mockImplementation(() => {});

        lg.LiteGraph.onNodeTypeRegistered = jest.fn();
        lg.LiteGraph.onNodeTypeReplaced = jest.fn();
        lg.LiteGraph.registerNodeType("math/sum", Sum);
        expect(lg.LiteGraph.onNodeTypeRegistered).toHaveBeenCalled();
        expect(lg.LiteGraph.onNodeTypeReplaced).not.toHaveBeenCalled();
        lg.LiteGraph.registerNodeType("math/sum", Sum);
        expect(lg.LiteGraph.onNodeTypeReplaced).toHaveBeenCalled();
        expect(consoleSpy).toHaveBeenCalledWith(
            expect.stringMatching("replacing node type")
        );
        expect(consoleSpy).toHaveBeenCalledWith(
            expect.stringMatching("math/sum")
        );
    });

    test("node with title", () => {
        Sum.title = "The sum title";
        lg.LiteGraph.registerNodeType("math/sum", Sum);
        let node = lg.LiteGraph.registered_node_types["math/sum"];
        expect(node.title).toBe("The sum title");
        expect(node.title).not.toBe(node.name);
    });

    test("handle error simple object", () => {
        expect(() =>
            lg.LiteGraph.registerNodeType("math/sum", { simple: "type" })
        ).toThrow("Cannot register a simple object");
    });

    test("check shape mapping", () => {
        lg.LiteGraph.registerNodeType("math/sum", Sum);

        const node_type = lg.LiteGraph.registered_node_types["math/sum"];
        expect(new node_type().shape).toBe(undefined);
        node_type.prototype.shape = "default";
        expect(new node_type().shape).toBe(undefined);
        node_type.prototype.shape = "box";
        expect(new node_type().shape).toBe(lg.LiteGraph.BOX_SHAPE);
        node_type.prototype.shape = "round";
        expect(new node_type().shape).toBe(lg.LiteGraph.ROUND_SHAPE);
        node_type.prototype.shape = "circle";
        expect(new node_type().shape).toBe(lg.LiteGraph.CIRCLE_SHAPE);
        node_type.prototype.shape = "card";
        expect(new node_type().shape).toBe(lg.LiteGraph.CARD_SHAPE);
        node_type.prototype.shape = "custom_shape";
        expect(new node_type().shape).toBe("custom_shape");

        // Check that also works for replaced node types
        jest.spyOn(console, "log").mockImplementation(() => {});
        function NewCalcSum(a, b) {
            return a + b;
        }
        lg.LiteGraph.registerNodeType("math/sum", NewCalcSum);
        const new_node_type = lg.LiteGraph.registered_node_types["math/sum"];
        new_node_type.prototype.shape = "box";
        expect(new new_node_type().shape).toBe(lg.LiteGraph.BOX_SHAPE);
    });

    test("onPropertyChanged warning", () => {
        const consoleSpy = jest
            .spyOn(console, "warn")
            .mockImplementation(() => {});

        Sum.prototype.onPropertyChange = true;
        lg.LiteGraph.registerNodeType("math/sum", Sum);
        expect(consoleSpy).toBeCalledTimes(1);
        expect(consoleSpy).toBeCalledWith(
            expect.stringContaining("has onPropertyChange method")
        );
        expect(consoleSpy).toBeCalledWith(expect.stringContaining("math/sum"));
    });

    test("registering supported file extensions", () => {
        expect(lg.LiteGraph.node_types_by_file_extension).toEqual({});

        // Create two node types with calc_times overriding .pdf
        Sum.supported_extensions = ["PDF", "exe", null];
        function Times() {
            this.addInput("a", "number");
            this.addInput("b", "number");
            this.addOutput("times", "number");
        }
        Times.prototype.onExecute = function (a, b) {
            this.setOutputData(0, a * b);
        };
        Times.supported_extensions = ["pdf", "jpg"];
        lg.LiteGraph.registerNodeType("math/sum", Sum);
        lg.LiteGraph.registerNodeType("math/times", Times);

        expect(
            Object.keys(lg.LiteGraph.node_types_by_file_extension).length
        ).toBe(3);
        expect(lg.LiteGraph.node_types_by_file_extension).toHaveProperty("pdf");
        expect(lg.LiteGraph.node_types_by_file_extension).toHaveProperty("exe");
        expect(lg.LiteGraph.node_types_by_file_extension).toHaveProperty("jpg");

        expect(lg.LiteGraph.node_types_by_file_extension.exe).toBe(Sum);
        expect(lg.LiteGraph.node_types_by_file_extension.pdf).toBe(Times);
        expect(lg.LiteGraph.node_types_by_file_extension.jpg).toBe(Times);
    });

    test("register in/out slot types", () => {
        expect(lg.LiteGraph.registered_slot_in_types).toEqual({});
        expect(lg.LiteGraph.registered_slot_out_types).toEqual({});

        // Test slot type registration with first type
        lg.LiteGraph.auto_load_slot_types = true;
        lg.LiteGraph.registerNodeType("math/sum", Sum);
        expect(lg.LiteGraph.registered_slot_in_types).toEqual({
            number: { nodes: ["math/sum"] },
        });
        expect(lg.LiteGraph.registered_slot_out_types).toEqual({
            number: { nodes: ["math/sum"] },
        });

        // Test slot type registration with second type
        function ToInt() {
            this.addInput("string", "string");
            this.addOutput("number", "number");
        };
        ToInt.prototype.onExecute = function (str) {
            this.setOutputData(0, Number(str));
        };
        lg.LiteGraph.registerNodeType("basic/to_int", ToInt);
        expect(lg.LiteGraph.registered_slot_in_types).toEqual({
            number: { nodes: ["math/sum"] },
            string: { nodes: ["basic/to_int"] },
        });
        expect(lg.LiteGraph.registered_slot_out_types).toEqual({
            number: { nodes: ["math/sum", "basic/to_int"] },
        });
    });
});

describe("unregister node types", () => {
    let lg;
    let Sum;

    beforeEach(() => {
        jest.resetModules();
        lg = require("./litegraph");
        Sum = function Sum() {
            this.addInput("a", "number");
            this.addInput("b", "number");
            this.addOutput("sum", "number");
        };
        Sum.prototype.onExecute = function (a, b) {
            this.setOutputData(0, a + b);
        };
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test("remove by name", () => {
        lg.LiteGraph.registerNodeType("math/sum", Sum);
        expect(lg.LiteGraph.registered_node_types["math/sum"]).toBeTruthy();

        lg.LiteGraph.unregisterNodeType("math/sum");
        expect(lg.LiteGraph.registered_node_types["math/sum"]).toBeFalsy();
    });

    test("remove by object", () => {
        lg.LiteGraph.registerNodeType("math/sum", Sum);
        expect(lg.LiteGraph.registered_node_types["math/sum"]).toBeTruthy();

        lg.LiteGraph.unregisterNodeType(Sum);
        expect(lg.LiteGraph.registered_node_types["math/sum"]).toBeFalsy();
    });

    test("try removing with wrong name", () => {
        expect(() => lg.LiteGraph.unregisterNodeType("missing/type")).toThrow(
            "node type not found: missing/type"
        );
    });

    test("no constructor name", () => {
        function BlankNode() {}
        BlankNode.constructor = {}
        lg.LiteGraph.registerNodeType("blank/node", BlankNode);
        expect(lg.LiteGraph.registered_node_types["blank/node"]).toBeTruthy()

        lg.LiteGraph.unregisterNodeType("blank/node");
        expect(lg.LiteGraph.registered_node_types["blank/node"]).toBeFalsy();
    })
});

describe("selectable", () => {
    let lg;

    beforeEach(() => {
        jest.resetModules();
        lg = require("./litegraph");
    });

    test("non-selectable nodes are skipped by every selection path", () => {
        const graph = new lg.LGraph();
        const canvas = new lg.LGraphCanvas(null, graph, { skip_render: true });
        const a = new lg.LGraphNode("a");
        const b = new lg.LGraphNode("b");
        graph.add(a);
        graph.add(b);
        b.selectable = false;
        canvas.onNodeSelected = jest.fn();

        canvas.processNodeSelected(a);
        canvas.processNodeSelected(b);
        expect(a.is_selected).toBe(true);
        expect(b.is_selected).toBeFalsy();
        expect(canvas.onNodeSelected).toHaveBeenCalledTimes(1);

        canvas.selectNodes(); // select all
        expect(Object.keys(canvas.selected_nodes)).toEqual([String(a.id)]);
    });
});

describe("connecting highlight", () => {
    let lg;

    beforeEach(() => {
        jest.resetModules();
        lg = require("./litegraph");
    });

    test("is cleared when a dragged link is released", () => {
        const graph = new lg.LGraph();
        const canvas = new lg.LGraphCanvas(null, graph, { skip_render: true, skip_events: true });
        canvas.getCanvasWindow = () => ({ document: {} }); // no DOM in the tests
        canvas.adjustMouseEvent = () => {};
        canvas.saveState = () => {}; // calls graphToJson, which the library does not define
        const node = new lg.LGraphNode("a");
        node.addOutput("out", "number");
        graph.add(node);
        canvas.connecting_node = node;
        canvas.connecting_output = node.outputs[0];
        canvas.connecting_slot = 0;
        canvas._highlight_input = [10, 10];
        canvas._highlight_input_slot = {};
        canvas._highlight_output = [20, 20];

        canvas.processMouseUp({ canvasX: 500, canvasY: 500, clientX: 500, clientY: 500, which: 1, button: 0, type: "pointerup",
            isPrimary: true, pointerId: 1, preventDefault: () => {}, stopPropagation: () => {} });

        expect(canvas.connecting_node).toBeNull();
        expect(canvas._highlight_input).toBeNull();
        expect(canvas._highlight_input_slot).toBeNull();
        expect(canvas._highlight_output).toBeNull();
    });
});

describe("minimap", () => {
    let lg;
    let graphCanvas;

    beforeEach(() => {
        jest.resetModules();
        lg = require("./litegraph");
        graphCanvas = Object.assign(Object.create(lg.LGraphCanvas.prototype), {
            canvas: { width: 800, height: 600 },
            show_minimap: true,
            minimap_width: 200,
            minimap_height: 140,
            minimap_margin: 16,
            minimap_padding: 8,
            graph: {
                _nodes: [
                    {
                        getBounding: (out) => {
                            out[0] = 1000;
                            out[1] = 1000;
                            out[2] = 200;
                            out[3] = 100;
                            return out;
                        },
                    },
                ],
            },
            ds: { visible_area: [0, 0, 800, 600], offset: [0, 0], scale: 1 },
            setDirty: jest.fn(),
        });
    });

    test("is drawn in the bottom-left corner", () => {
        expect(graphCanvas.getMinimapRect()).toEqual([16, 444, 200, 140]);
        expect(graphCanvas.isOverMinimap(20, 500)).toBe(true);
        expect(graphCanvas.isOverMinimap(300, 500)).toBe(false);
        graphCanvas.show_minimap = false;
        expect(graphCanvas.isOverMinimap(20, 500)).toBe(false);
    });

    test("covers all the nodes and the visible area", () => {
        expect(graphCanvas.computeMinimapBounds()).toEqual([0, 0, 1200, 1100]);
    });

    test("clicking its center centers the view on the graph bounds", () => {
        graphCanvas.centerOnMinimapPosition(116, 514);
        expect(graphCanvas.ds.offset[0]).toBeCloseTo(-200);
        expect(graphCanvas.ds.offset[1]).toBeCloseTo(-250);
        expect(graphCanvas.setDirty).toHaveBeenCalledWith(true, true);
    });
});
describe("waterjade node subtitle", () => {
    let lg;
    let ctx;
    const TITLE_HEIGHT = 54;

    beforeEach(() => {
        jest.resetModules();
        lg = require("./litegraph");
        global.LiteGraph = lg.LiteGraph;
        jest.isolateModules(() => {
            new Function(
                require("fs").readFileSync(
                    require("path").join(__dirname, "nodes/waterjade.js"),
                    "utf8"
                )
            ).call(global);
        });
        ctx = { fillText: jest.fn() };
    });

    afterEach(() => {
        delete global.LiteGraph;
    });

    function drawTitle(subtitle) {
        const node = lg.LiteGraph.createNode(
            lg.LiteGraph.WaterjadeNodeTypes.NODE
        );
        node.title = "Junction 1";
        node.subtitle = subtitle;
        node.onDrawTitleText(ctx, TITLE_HEIGHT, node.size, 1, "13px Arial", false);
    }

    test("without a subtitle, only the title is drawn", () => {
        drawTitle(undefined);
        expect(ctx.fillText).toHaveBeenCalledTimes(1);
        expect(ctx.fillText.mock.calls[0][0]).toBe("Junction 1");
    });

    test("with a subtitle, it is drawn under the title", () => {
        drawTitle("Junction");
        expect(ctx.fillText).toHaveBeenCalledTimes(2);
        const [[title, , titleY], [subtitle, , subtitleY]] =
            ctx.fillText.mock.calls;
        expect(title).toBe("Junction 1");
        expect(subtitle).toBe("Junction");
        expect(subtitleY).toBeGreaterThan(titleY);
    });
});
