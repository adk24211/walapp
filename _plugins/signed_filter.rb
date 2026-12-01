# 차이 금액: -6380 → "−6,380", 2432 → "+2,432", 0 → "0".
# 표에서 '얼마나 달라지나' 를 적을 때 쓴다. 금액이면 signed_won — "−6,380원", "+2,432원", "0원". 빼기는 하이픈이 아니라 빼기 기호(U+2212)라 숫자 폭에 맞고,
# 화면 낭독기도 '마이너스' 로 읽는다. 세 자리 쉼표는 number_filters.rb 의 comma 와 같다.
module Jekyll
  module SignedFilter
    MINUS = "−"

    def signed(input)
      return input if input.nil?

      s = input.to_s.strip
      return input unless s.match?(/\A[-+]?\d+\z/)

      n = s.to_i
      body = n.abs.to_s.reverse.scan(/\d{1,3}/).join(",").reverse
      return body if n.zero?

      (n.negative? ? MINUS : "+") + body
    end

    # 늘거나 준 금액 — 화면의 금액은 모두 원을 붙인다(number_filters.rb 의 won): "+2,432원", "−6,380원", "0원"
    def signed_won(input)
      s = signed(input)
      s.equal?(input) ? input : "#{s}원"
    end
  end
end

Liquid::Template.register_filter(Jekyll::SignedFilter)
