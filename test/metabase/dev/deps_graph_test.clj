(ns metabase.dev.deps-graph-test
  (:require
   [clojure.test :refer [deftest is testing]]
   [dev.deps-graph :as deps-graph]))

(set! *warn-on-reflection* true)

(deftest ^:parallel kondo-config-diff-excludes-ns-prefix-test
  (testing "kondo-config-diff does not report the human-owned :ns-prefix as extraneous drift"
    ;; Two modules whose regenerated :api/:uses reproduce the committed values exactly, so :ns-prefix
    ;; is the only key that could show up in the diff. With it excluded, the diff must be empty.
    (let [config '{a {:ns-prefix "metabase.a-legacy" :api #{metabase.a-legacy.core} :uses #{}}
                   b {:ns-prefix "metabase.b-legacy" :api #{}                        :uses #{a}}}
          deps   '[{:module a :namespace metabase.a-legacy.core
                    :filename "src/metabase/a_legacy/core.clj" :deps []}
                   {:module b :namespace metabase.b-legacy.core
                    :filename "src/metabase/b_legacy/core.clj"
                    :deps [{:module a :namespace metabase.a-legacy.core}]}]]
      (with-redefs [deps-graph/kondo-config (constantly config)]
        (is (not (re-find #"ns-prefix" (pr-str (deps-graph/kondo-config-diff deps))))
            "the :ns-prefix key must not appear in the config diff")))))
