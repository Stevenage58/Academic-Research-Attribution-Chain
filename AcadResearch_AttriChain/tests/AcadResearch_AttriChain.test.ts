import { describe, expect, it } from "vitest";

const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const researcher1 = accounts.get("wallet_1")!;
const researcher2 = accounts.get("wallet_2")!;
const reviewer = accounts.get("wallet_3")!;

describe("Academic Research Attribution Chain", () => {
  
  describe("Paper Publishing", () => {
    it("should publish a research paper successfully", () => {
      const { result } = simnet.callPublicFn(
        "AcadResearch_AttriChain",
        "publish-paper",
        [
          Cl.stringAscii("Quantum Computing Advances"),
          Cl.stringAscii("This paper explores recent breakthroughs in quantum computing"),
          Cl.stringAscii("QmXkzYnP9..."),
          Cl.stringAscii("Computer Science")
        ],
        researcher1
      );
      
      expect(result).toBeOk(Cl.uint(1));
    });

    it("should reject paper with empty title", () => {
      const { result } = simnet.callPublicFn(
        "AcadResearch_AttriChain",
        "publish-paper",
        [
          Cl.stringAscii(""),
          Cl.stringAscii("Abstract text"),
          Cl.stringAscii("QmXkzYnP9..."),
          Cl.stringAscii("Physics")
        ],
        researcher1
      );
      
      expect(result).toBeErr(Cl.uint(104)); // err-invalid-input
    });

    it("should increment paper count", () => {
      simnet.callPublicFn(
        "AcadResearch_AttriChain",
        "publish-paper",
        [
          Cl.stringAscii("AI in Healthcare"),
          Cl.stringAscii("Machine learning applications"),
          Cl.stringAscii("QmAbc123..."),
          Cl.stringAscii("Medicine")
        ],
        researcher1
      );

      const { result } = simnet.callReadOnlyFn(
        "AcadResearch_AttriChain",
        "get-paper-count",
        [],
        researcher1
      );
      
      expect(result).toBeUint(1);
    });
  });

  describe("Co-authorship", () => {
    it("should add co-author to paper", () => {
      // First publish a paper
      simnet.callPublicFn(
        "AcadResearch_AttriChain",
        "publish-paper",
        [
          Cl.stringAscii("Blockchain Research"),
          Cl.stringAscii("Decentralized systems study"),
          Cl.stringAscii("QmDef456..."),
          Cl.stringAscii("Cryptography")
        ],
        researcher1
      );

      // Add co-author
      const { result } = simnet.callPublicFn(
        "AcadResearch_AttriChain",
        "add-coauthor",
        [Cl.uint(1), Cl.principal(researcher2), Cl.uint(30)],
        researcher1
      );
      
      expect(result).toBeOk(Cl.bool(true));
    });

    it("should prevent non-author from adding co-author", () => {
      simnet.callPublicFn(
        "AcadResearch_AttriChain",
        "publish-paper",
        [
          Cl.stringAscii("Neuroscience Paper"),
          Cl.stringAscii("Brain connectivity research"),
          Cl.stringAscii("QmGhi789..."),
          Cl.stringAscii("Neuroscience")
        ],
        researcher1
      );

      const { result } = simnet.callPublicFn(
        "AcadResearch_AttriChain",
        "add-coauthor",
        [Cl.uint(1), Cl.principal(deployer), Cl.uint(20)],
        researcher2 // Not the author
      );
      
      expect(result).toBeErr(Cl.uint(105)); // err-not-author
    });
  });

  describe("Citations", () => {
    it("should create citation between papers", () => {
      // Publish first paper
      simnet.callPublicFn(
        "AcadResearch_AttriChain",
        "publish-paper",
        [
          Cl.stringAscii("Original Research"),
          Cl.stringAscii("Foundational work"),
          Cl.stringAscii("QmJkl012..."),
          Cl.stringAscii("Biology")
        ],
        researcher1
      );

      // Publish second paper
      simnet.callPublicFn(
        "AcadResearch_AttriChain",
        "publish-paper",
        [
          Cl.stringAscii("Follow-up Study"),
          Cl.stringAscii("Building on previous work"),
          Cl.stringAscii("QmMno345..."),
          Cl.stringAscii("Biology")
        ],
        researcher2
      );

      // Create citation
      const { result } = simnet.callPublicFn(
        "AcadResearch_AttriChain",
        "cite-paper",
        [Cl.uint(2), Cl.uint(1), Cl.stringAscii("Referenced in introduction")],
        researcher2
      );
      
      expect(result).toBeOk(Cl.uint(1));
    });

    it("should prevent self-citation", () => {
      simnet.callPublicFn(
        "AcadResearch_AttriChain",
        "publish-paper",
        [
          Cl.stringAscii("Self-Citing Paper"),
          Cl.stringAscii("Should not cite itself"),
          Cl.stringAscii("QmPqr678..."),
          Cl.stringAscii("Mathematics")
        ],
        researcher1
      );

      const { result } = simnet.callPublicFn(
        "AcadResearch_AttriChain",
        "cite-paper",
        [Cl.uint(1), Cl.uint(1), Cl.stringAscii("Self reference")],
        researcher1
      );
      
      expect(result).toBeErr(Cl.uint(106)); // err-self-citation
    });

    it("should update citation count on cited paper", () => {
      // Publish papers
      simnet.callPublicFn(
        "AcadResearch_AttriChain",
        "publish-paper",
        [
          Cl.stringAscii("Cited Work"),
          Cl.stringAscii("Popular research"),
          Cl.stringAscii("QmStu901..."),
          Cl.stringAscii("Chemistry")
        ],
        researcher1
      );

      simnet.callPublicFn(
        "AcadResearch_AttriChain",
        "publish-paper",
        [
          Cl.stringAscii("Citing Work"),
          Cl.stringAscii("References the cited work"),
          Cl.stringAscii("QmVwx234..."),
          Cl.stringAscii("Chemistry")
        ],
        researcher2
      );

      // Create citation
      simnet.callPublicFn(
        "AcadResearch_AttriChain",
        "cite-paper",
        [Cl.uint(2), Cl.uint(1), Cl.stringAscii("Key reference")],
        researcher2
      );

      // Check citation count
      const { result } = simnet.callReadOnlyFn(
        "AcadResearch_AttriChain",
        "get-paper",
        [Cl.uint(1)],
        researcher1
      );
      
      expect(result).toBeSome(
        Cl.tuple({
          author: Cl.principal(researcher1),
          title: Cl.stringAscii("Cited Work"),
          abstract: Cl.stringAscii("Popular research"),
          "ipfs-hash": Cl.stringAscii("QmStu901..."),
          timestamp: Cl.uint(1),
          "citation-count": Cl.uint(1),
          "peer-reviewed": Cl.bool(false),
          field: Cl.stringAscii("Chemistry")
        })
      );
    });
  });

  describe("Peer Reviews", () => {
    it("should submit peer review successfully", () => {
      // Publish paper
      simnet.callPublicFn(
        "AcadResearch_AttriChain",
        "publish-paper",
        [
          Cl.stringAscii("Review Target"),
          Cl.stringAscii("Paper to be reviewed"),
          Cl.stringAscii("QmYza567..."),
          Cl.stringAscii("Physics")
        ],
        researcher1
      );

      // Submit review
      const { result } = simnet.callPublicFn(
        "AcadResearch_AttriChain",
        "submit-review",
        [
          Cl.uint(1),
          Cl.uint(4),
          Cl.stringAscii("Excellent methodology and clear results")
        ],
        reviewer
      );
      
      expect(result).toBeOk(Cl.uint(1));
    });

    it("should prevent author from reviewing own paper", () => {
      simnet.callPublicFn(
        "AcadResearch_AttriChain",
        "publish-paper",
        [
          Cl.stringAscii("My Research"),
          Cl.stringAscii("Cannot self-review"),
          Cl.stringAscii("QmBcd890..."),
          Cl.stringAscii("Engineering")
        ],
        researcher1
      );

      const { result } = simnet.callPublicFn(
        "AcadResearch_AttriChain",
        "submit-review",
        [Cl.uint(1), Cl.uint(5), Cl.stringAscii("Perfect work!")],
        researcher1
      );
      
      expect(result).toBeErr(Cl.uint(103)); // err-unauthorized
    });

    it("should reject invalid rating", () => {
      simnet.callPublicFn(
        "AcadResearch_AttriChain",
        "publish-paper",
        [
          Cl.stringAscii("Rating Test"),
          Cl.stringAscii("Test invalid ratings"),
          Cl.stringAscii("QmEfg123..."),
          Cl.stringAscii("Statistics")
        ],
        researcher1
      );

      const { result } = simnet.callPublicFn(
        "AcadResearch_AttriChain",
        "submit-review",
        [Cl.uint(1), Cl.uint(6), Cl.stringAscii("Too high rating")],
        reviewer
      );
      
      expect(result).toBeErr(Cl.uint(104)); // err-invalid-input
    });
  });

  describe("Author Statistics", () => {
    it("should track author publication count", () => {
      // Publish multiple papers
      simnet.callPublicFn(
        "AcadResearch_AttriChain",
        "publish-paper",
        [
          Cl.stringAscii("Paper 1"),
          Cl.stringAscii("First publication"),
          Cl.stringAscii("QmHij456..."),
          Cl.stringAscii("Economics")
        ],
        researcher1
      );

      simnet.callPublicFn(
        "AcadResearch_AttriChain",
        "publish-paper",
        [
          Cl.stringAscii("Paper 2"),
          Cl.stringAscii("Second publication"),
          Cl.stringAscii("QmKlm789..."),
          Cl.stringAscii("Economics")
        ],
        researcher1
      );

      const { result } = simnet.callReadOnlyFn(
        "AcadResearch_AttriChain",
        "get-author-stats",
        [Cl.principal(researcher1)],
        researcher1
      );
      
      expect(result).toBeSome(
        Cl.tuple({
          "papers-published": Cl.uint(2),
          "total-citations": Cl.uint(0),
          "h-index": Cl.uint(0),
          "joined-timestamp": Cl.uint(1)
        })
      );
    });
  });

  describe("Administrative Functions", () => {
    it("should allow owner to mark paper as peer-reviewed", () => {
      simnet.callPublicFn(
        "AcadResearch_AttriChain",
        "publish-paper",
        [
          Cl.stringAscii("Reviewed Paper"),
          Cl.stringAscii("Will be marked reviewed"),
          Cl.stringAscii("QmNop012..."),
          Cl.stringAscii("Sociology")
        ],
        researcher1
      );

      const { result } = simnet.callPublicFn(
        "AcadResearch_AttriChain",
        "mark-peer-reviewed",
        [Cl.uint(1)],
        deployer
      );
      
      expect(result).toBeOk(Cl.bool(true));
    });

    it("should prevent non-owner from marking peer-reviewed", () => {
      simnet.callPublicFn(
        "AcadResearch_AttriChain",
        "publish-paper",
        [
          Cl.stringAscii("Unauthorized Test"),
          Cl.stringAscii("Cannot be marked by non-owner"),
          Cl.stringAscii("QmQrs345..."),
          Cl.stringAscii("Psychology")
        ],
        researcher1
      );

      const { result } = simnet.callPublicFn(
        "AcadResearch_AttriChain",
        "mark-peer-reviewed",
        [Cl.uint(1)],
        researcher1
      );
      
      expect(result).toBeErr(Cl.uint(100)); // err-owner-only
    });
  });
});