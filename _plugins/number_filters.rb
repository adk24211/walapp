# 세 자리마다 쉼표. 소개 화면의 커버리지 숫자에서만 쓴다.
#
# 왜 필터가 필요했나: 사이트가 화면에 내는 수는 지금까지 전부 네 자리 미만이라
# ("총 405건", "89건") 그냥 찍어도 읽혔다. 커버리지는 원천 10,961건이 나오는데
# "10961건" 은 한 번에 안 읽힌다.
#
# Liquid 에는 자리 구분 필터가 없고, divided_by/modulo 로 흉내 내면 자릿수마다
# 분기가 생겨 템플릿이 읽기 어려워진다. 다섯 줄짜리 필터가 낫다.
#
# ⚠️ GitHub Pages 의 기본 빌드는 커스텀 플러그인을 무시하지만, 이 저장소는
#    워크플로에서 `bundle exec jekyll build` 를 직접 돌린 뒤 결과를 gh-pages 로
#    올린다(_plugins/hub_generator.rb 가 같은 이유로 동작한다).
module Jekyll
  module NumberFilters
    # 정수로 읽히지 않는 값은 건드리지 않고 그대로 돌려준다. 화면에 "0" 이나
    # 빈 칸이 튀어나오는 것보다 원래 값이 보이는 편이 고치기 쉽다.
    def comma(input)
      return input if input.nil?

      s = input.to_s.strip
      return input unless s.match?(/\A-?\d+\z/)

      sign = s.start_with?("-") ? "-" : ""
      digits = s.delete_prefix("-")
      sign + digits.reverse.scan(/\d{1,3}/).join(",").reverse
    end
  end
end

Liquid::Template.register_filter(Jekyll::NumberFilters)

# 금액 표기 — 화면의 모든 금액은 세 자리 쉼표 + 원이다(사장님 결정 2026-12-01: '금액에 세자리 콤마 형식 적용하고 끝에 원').
#   won:        3333333 → "3,333,333원", -148810 → "−148,810원", 97826.08 → "97,826.08원"   표·글·결과 모두 이것
#   signed_won: 10450 → "+10,450원", -6380 → "−6,380원", 0 → "0원"                      늘거나 준 금액(signed_filter.rb)
#   manwon:     2935813 → "293만 5,813원"   읽기 도움으로만 — 같은 금액의 won 곁(입력칸 아래 등)에서만 쓴다
# assets/js/calc/views.mjs 의 won·signedWon·manwon 과 똑같아야 한다(계산기 결과와 해설이 같은 모양).
# scripts/check_amounts.mjs 가 빌드한 화면에서 '원 없는 금액'·'만 원 표기만 있는 금액' 을 찾는다.
# 만·억 사이는 줄이 바뀌지 않는 공백(U+00A0)이다 — 한 금액이 두 줄로 갈라지지 않게.
module Jekyll
  module WonFilters
    NBSP = "\u00A0"

    MINUS = "−"

    # 정수·소수로 읽히지 않는 값은 그대로 돌려준다(comma 와 같은 까닭)
    def won(input)
      return input if input.nil?

      m = input.to_s.strip.match(/\A(-)?(\d+)(\.\d+)?\z/)
      return input unless m

      sign = m[1] ? MINUS : ""
      "#{sign}#{comma(m[2])}#{m[3]}원"
    end

    def manwon(input)
      return input if input.nil?
      s = input.to_s.strip
      return input unless s.match?(/\A-?\d+\z/)
      n = s.to_i
      sign = n.negative? ? "-" : ""
      n = n.abs
      eok, rest = n.divmod(100_000_000)
      man, won = rest.divmod(10_000)
      return "#{sign}#{comma(won)}원" if eok.zero? && man.zero?
      parts = []
      parts << "#{comma(eok)}억" if eok.positive?
      parts << "#{comma(man)}만" if man.positive?
      return sign + parts.join(NBSP) + NBSP + "#{comma(won)}원" if won.positive?
      sign + parts.join(NBSP) + NBSP + "원"
    end

    # 백만분율 → 퍼센트 문자열. 47500 → "4.75%"
    def ppm_pct(input)
      return input if input.nil?
      v = input.to_f / 10_000
      s = format("%.4f", v).sub(/0+\z/, "").sub(/\.\z/, "")
      "#{s}%"
    end

    # 글 속 날짜: "2026-01-01" → "2026년 1월 1일". 계산표·표·머리줄은 점 표기(2026.01.01)를 쓴다.
    def kdate(input)
      return input if input.nil?
      m = input.to_s.match(/\A(\d{4})-(\d{2})-(\d{2})/)
      return input unless m
      "#{m[1].to_i}년 #{m[2].to_i}월 #{m[3].to_i}일"
    end

    # 소수 둘째 자리까지 쉼표: 97826.08 → "97,826.08"
    def comma2(input)
      return input if input.nil?
      v = input.to_f
      whole = v.floor
      cents = ((v - whole) * 100).round
      if cents == 100 then whole += 1; cents = 0 end
      "#{comma(whole.to_s)}.#{cents.to_s.rjust(2, "0")}"
    end

    # 글 속 연월: "2026-03" → "2026년 3월". 날짜("2026-03-01")가 와도 연월만 쓴다.
    def kym(input)
      return input if input.nil?
      m = input.to_s.match(/\A(\d{4})-(\d{2})/)
      return input unless m
      "#{m[1].to_i}년 #{m[2].to_i}월"
    end

    # 점 표기 날짜: "2026-11-29" → "2026.11.29"
    # 날짜 점 표기 — 사이트 전체가 한 가지(2026.3.1, 2026.11.30, 달만 있으면 2026.7)를 쓴다. 앞의 0은 뗀다.
    def dotdate(input)
      return input if input.nil?
      m = input.to_s.match(/\A(\d{4})-(\d{1,2})(?:-(\d{1,2}))?/)
      return input.to_s.tr("-", ".") unless m
      [m[1], m[2].to_i, m[3] && m[3].to_i].compact.join(".")
    end
  end
end

Liquid::Template.register_filter(Jekyll::WonFilters)
